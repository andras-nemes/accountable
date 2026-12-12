"""The sign-in check on every API route: which routes are open, which tokens are refused, and the
person always taken from the token. Supabase's tokens are checked against a fixed test key set,
with no network."""

import json
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from io import BytesIO
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import select

from accountable import auth
from accountable.db import users

from .conftest import bearer

OPEN = {"/api/health", "/api/settings", "/api/local-sign-in"}
SUPABASE = "https://testproject.supabase.co"
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def protected_requests(app):
    """Every method and path of every route that needs a token, with ids filled in, from the
    app's own description of its routes."""
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api") and path not in OPEN:
            filled = re.sub(r"\{kind\}", "organizations", path)
            filled = re.sub(r"\{[a-z_]+\}", "1", filled)
            for method in operations:
                yield method.upper(), filled


def refused(response) -> bool:
    return response.status_code == 401 and response.json()["message"] == "Sign in to continue"


def test_every_route_but_the_open_ones_refuses_a_request_with_no_token(anonymous_client):
    from accountable.main import app

    requests = list(protected_requests(app))
    assert len(requests) > 20
    for method, path in requests:
        assert refused(anonymous_client.request(method, path)), (method, path)


def local_claims(**changes) -> dict:
    now = datetime.now(UTC)
    claims = {
        "sub": "local-priya",
        "email": "priya.shah@example.com",
        "aud": auth.LOCAL_AUDIENCE,
        "exp": now + timedelta(hours=1),
    }
    return {**claims, **changes}


@pytest.mark.parametrize(
    "token",
    [
        "not-a-token",
        jwt.encode(local_claims(exp=datetime.now(UTC) - timedelta(minutes=1)), "x" * 64, algorithm="HS256"),
        jwt.encode(local_claims(), "a-key-that-isnt-the-local-one-at-all-0123456789", algorithm="HS256"),
    ],
    ids=["garbage", "signed-elsewhere-and-expired", "wrong-key"],
)
def test_a_bad_local_token_is_refused(anonymous_client, token):
    assert refused(anonymous_client.get("/api/me", headers={"Authorization": f"Bearer {token}"}))


def test_an_expired_or_wrong_audience_local_token_is_refused(anonymous_client):
    key = auth._local_key()
    expired = jwt.encode(local_claims(exp=datetime.now(UTC) - timedelta(minutes=1)), key, algorithm="HS256")
    wrong_audience = jwt.encode(local_claims(aud="authenticated"), key, algorithm="HS256")
    for token in (expired, wrong_audience):
        assert refused(anonymous_client.get("/api/me", headers={"Authorization": f"Bearer {token}"}))


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_the_api_description_isnt_published(anonymous_client, path):
    assert anonymous_client.get(path).status_code == 404


def test_the_open_routes_answer_signed_out_and_show_no_data(anonymous_client):
    assert anonymous_client.get("/api/health").json() == {"status": "ok"}
    settings = anonymous_client.get("/api/settings").json()
    assert settings["auth"] == "local"
    assert [t["name"] for t in settings["teammates"]] == ["Priya Shah", "Tom Ellis", "Ana Costa"]

    token = anonymous_client.post("/api/local-sign-in", json={"user_id": "local-tom"}).json()["token"]
    me = anonymous_client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me == {"id": "local-tom", "email": "tom.ellis@example.com", "name": "Tom Ellis"}
    assert anonymous_client.post("/api/local-sign-in", json={"user_id": "someone-else"}).status_code == 422


def test_me_is_the_person_in_the_token(client):
    assert client.get("/api/me").json() == {
        "id": "local-priya",
        "email": "priya.shah@example.com",
        "name": "Priya Shah",
    }
    assert client.get("/api/me", headers=bearer("local-ana")).json()["name"] == "Ana Costa"


# ---------- Supabase ----------


class FixedKeys:
    """The project's signing keys, without fetching them."""

    def check(self) -> None:
        pass

    def key_for(self, _token):
        return SIGNING_KEY.public_key()


def supabase_token(key=SIGNING_KEY, **changes) -> str:
    now = datetime.now(UTC)
    claims = {
        "sub": "6f1c2d4e-0000-4000-8000-000000000001",
        "email": "sam.rivera@halden.example",
        "user_metadata": {"display_name": "Sam Rivera"},
        "aud": "authenticated",
        "iss": f"{SUPABASE}/auth/v1",
        "exp": now + timedelta(hours=1),
        "iat": now,
        **changes,
    }
    return jwt.encode(claims, key, algorithm="ES256")


@pytest.fixture
def supabase_app(engine, monkeypatch):
    """The app as it runs against Supabase, on the test's SQLite copy. Its startup isn't run,
    so nothing reaches for the network or the settings check."""
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    auth.use_supabase_keys(FixedKeys())
    from accountable.main import create_app

    yield TestClient(create_app())
    auth.use_supabase_keys(None)


def test_a_supabase_token_reaches_the_data_and_names_the_person(supabase_app):
    response = supabase_app.get("/api/me", headers={"Authorization": f"Bearer {supabase_token()}"})
    assert response.json() == {
        "id": "6f1c2d4e-0000-4000-8000-000000000001",
        "email": "sam.rivera@halden.example",
        "name": "Sam Rivera",
    }


@pytest.mark.parametrize(
    "token",
    [
        supabase_token(exp=datetime.now(UTC) - timedelta(minutes=1)),
        supabase_token(key=OTHER_KEY),
        supabase_token(aud="anon"),
        supabase_token(iss="https://anotherproject.supabase.co/auth/v1"),
    ],
    ids=["expired", "other-key", "wrong-audience", "other-project"],
)
def test_a_bad_supabase_token_is_refused(supabase_app, token):
    assert refused(supabase_app.get("/api/me", headers={"Authorization": f"Bearer {token}"}))


class UnreachableKeys(FixedKeys):
    def key_for(self, _token):
        raise jwt.PyJWKClientConnectionError("Fail to fetch data from the url")


def test_keys_that_cant_be_fetched_answer_503_not_signed_out(supabase_app):
    """A Supabase or network hiccup mustn't sign the whole team out."""
    auth.use_supabase_keys(UnreachableKeys())
    response = supabase_app.get("/api/me", headers={"Authorization": f"Bearer {supabase_token()}"})
    assert response.status_code == 503
    assert response.json()["message"] == auth.KEYS_UNAVAILABLE


def test_against_supabase_the_settings_give_the_public_key_and_local_sign_in_doesnt_exist(supabase_app):
    settings = supabase_app.get("/api/settings").json()
    assert settings == {"auth": "supabase", "supabase_url": SUPABASE, "publishable_key": "sb_publishable_test"}
    assert supabase_app.post("/api/local-sign-in", json={"user_id": "local-priya"}).status_code in (404, 405)
    local = auth.local_token("local-priya")
    assert refused(supabase_app.get("/api/me", headers={"Authorization": f"Bearer {local}"}))


# ---------- Names and the users table ----------


@pytest.mark.parametrize(
    ("claims", "name"),
    [
        ({"user_metadata": {"display_name": "  Priya   Shah "}, "email": "p@x.com"}, "Priya Shah"),
        ({"user_metadata": {"full_name": "Tom Ellis"}, "email": "t@x.com"}, "Tom Ellis"),
        ({"user_metadata": {"name": "Ana Costa"}, "email": "a@x.com"}, "Ana Costa"),
        ({"user_metadata": {"display_name": ""}, "email": "priya.shah@example.com"}, "priya.shah"),
        ({"email": "sam@example.com"}, "sam"),
        ({}, "Someone"),
    ],
)
def test_the_name_is_the_display_name_or_the_start_of_the_email(claims, name):
    assert auth.name_from_claims(claims) == name


def stored(engine, person_id):
    with engine.connect() as conn:
        return conn.execute(select(users).where(users.c.id == person_id)).mappings().first()


def test_users_follows_a_renamed_person_and_isnt_written_otherwise(supabase_app, engine):
    old = supabase_token(iat=datetime.now(UTC) - timedelta(minutes=10))
    headers = {"Authorization": f"Bearer {old}"}
    supabase_app.get("/api/me", headers=headers)
    first = stored(engine, "6f1c2d4e-0000-4000-8000-000000000001")
    assert first["name"] == "Sam Rivera"

    auth.forget_everyone()  # as after a restart: the database is checked, and nothing changed
    supabase_app.get("/api/me", headers=headers)
    assert stored(engine, "6f1c2d4e-0000-4000-8000-000000000001")["updated_at"] == first["updated_at"]

    renamed = supabase_token(user_metadata={"display_name": "Sam Rivera-Lund"})
    supabase_app.get("/api/me", headers={"Authorization": f"Bearer {renamed}"})
    assert stored(engine, "6f1c2d4e-0000-4000-8000-000000000001")["name"] == "Sam Rivera-Lund"


def test_a_signed_out_request_is_refused_before_its_body_is_read(anonymous_client):
    """Malformed JSON would be a 422, but signed out it never gets that far."""
    for method, path in (("POST", "/api/organizations"), ("PATCH", "/api/deals/1"), ("POST", "/api/deals/1/move")):
        response = anonymous_client.request(
            method, path, content=b"{not json", headers={"Content-Type": "application/json"}
        )
        assert refused(response), (method, path)


def test_two_first_requests_from_a_new_person_dont_clash(engine, monkeypatch):
    person = auth.Person(id="new-person", email="new@halden.example", name="New Person", issued_at=1)
    ready = threading.Barrier(2)
    write_user = auth._write_user

    def write_together(*args):
        ready.wait(timeout=2)
        write_user(*args)

    monkeypatch.setattr(auth, "_write_user", write_together)
    with ThreadPoolExecutor(2) as pool:
        assert list(pool.map(auth.remember, [person, person])) == [person, person]
    assert stored(engine, "new-person")["name"] == "New Person"


def test_a_session_older_than_a_rename_doesnt_put_the_old_name_back(supabase_app, engine):
    person_id = "6f1c2d4e-0000-4000-8000-000000000001"
    now = datetime.now(UTC)
    old_session = supabase_token(iat=now - timedelta(minutes=30))
    first_rename = supabase_token(iat=now - timedelta(minutes=20), user_metadata={"display_name": "Sam Rivera-Lund"})
    second_rename = supabase_token(iat=now - timedelta(minutes=10), user_metadata={"display_name": "Sam Lund"})
    for token in [first_rename, old_session, second_rename]:
        response = supabase_app.get("/api/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 200
    assert stored(engine, person_id)["name"] == "Sam Lund"
    response = supabase_app.get("/api/me", headers={"Authorization": f"Bearer {first_rename}"})
    assert response.json()["name"] == "Sam Lund"
    assert stored(engine, person_id)["name"] == "Sam Lund"


def test_a_revoked_signing_key_stops_working_when_the_key_list_expires(monkeypatch):
    elapsed = 0.0
    clock = SimpleNamespace(monotonic=lambda: elapsed)
    for module in ("jwt.api_jwk", "jwt.jwk_set_cache", "jwt.jwks_client"):
        monkeypatch.setattr(f"{module}.time", clock)
    original = ECAlgorithm.to_jwk(SIGNING_KEY.public_key(), as_dict=True)
    replacement = ECAlgorithm.to_jwk(OTHER_KEY.public_key(), as_dict=True)
    key_list = {"keys": [{**original, "kid": "original"}]}

    def public_key_list(*_handlers):
        return SimpleNamespace(open=lambda *_args, **_kwargs: BytesIO(json.dumps(key_list).encode()))

    monkeypatch.setattr("jwt.jwks_client.urllib.request.build_opener", public_key_list)
    keys = auth.SupabaseKeys(SUPABASE)
    assert keys.client.get_signing_key("original").key_id == "original"
    key_list["keys"] = [{**replacement, "kid": "replacement"}]
    elapsed = 301.0
    with pytest.raises(jwt.PyJWKClientError):
        keys.client.get_signing_key("original")
    assert keys.client.get_signing_key("replacement").key_id == "replacement"
