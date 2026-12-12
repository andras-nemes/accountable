"""Who's asking: the session token on every API request, checked here.

With Supabase, the token is checked against the project's public signing keys (fetched once and
cached), its audience and its issuer, so a token from another project fails. Locally, a made-up
teammate's token is signed with a key kept next to the local database file. Either way the person
comes from the token and never from anything else in the request.
"""

import secrets
import threading
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

import jwt
from fastapi import Header, HTTPException
from sqlalchemy import insert, select, update

from accountable.config import auth_mode, db_path, supabase_url
from accountable.db import get_engine, users, utcnow

SIGN_IN_MESSAGE = "Sign in to continue"
KEYS_UNAVAILABLE = "Can't check your sign-in right now. Try again in a moment."
LOCAL_AUDIENCE = "accountable-local"
LOCAL_TOKEN_DAYS = 30
NAME_KEYS = ("display_name", "full_name", "name")


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str


def name_from_claims(claims: dict[str, Any]) -> str:
    """The display name set in Supabase's dashboard, else the part of the email before the @."""
    metadata = claims.get("user_metadata") or {}
    for key in NAME_KEYS:
        value = metadata.get(key)
        if isinstance(value, str) and value.strip():
            return " ".join(value.split())
    email = claims.get("email") or ""
    return email.split("@")[0] or "Someone"


# ---------- Local sign-in ----------


def _local_key() -> str:
    """The key for local tokens, made once and kept beside the database file, so a restart of
    `npm run dev` keeps everyone signed in."""
    path = db_path().with_name(db_path().name + ".auth-key")
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(secrets.token_hex(32), encoding="utf-8")
    return path.read_text(encoding="utf-8").strip()


def local_token(user_id: str) -> str:
    """A made-up teammate's token, for local sign-in and the tests."""
    from accountable.seed.teammates import TEAMMATES

    teammate = next((t for t in TEAMMATES if t["id"] == user_id), None)
    if teammate is None:
        raise ValueError("Not a made-up teammate")
    now = datetime.now(UTC)
    claims = {
        "sub": teammate["id"],
        "email": teammate["email"],
        "user_metadata": {"display_name": teammate["name"]},
        "aud": LOCAL_AUDIENCE,
        "iat": now,
        "exp": now + timedelta(days=LOCAL_TOKEN_DAYS),
    }
    return jwt.encode(claims, _local_key(), algorithm="HS256")


def _local_claims(token: str) -> dict:
    return jwt.decode(token, _local_key(), algorithms=["HS256"], audience=LOCAL_AUDIENCE)


# ---------- Supabase ----------


class SupabaseKeys:
    """The project's public signing keys, fetched once and cached by PyJWT."""

    def __init__(self, url: str) -> None:
        self.client = jwt.PyJWKClient(f"{url}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=3600)

    def check(self) -> None:
        """Raises if the project has no signing keys, which every sign-in would then fail on."""
        self.client.get_signing_keys()

    def key_for(self, token: str):
        return self.client.get_signing_key_from_jwt(token).key


_keys: SupabaseKeys | None = None


def supabase_keys() -> SupabaseKeys:
    global _keys
    if _keys is None:
        _keys = SupabaseKeys(supabase_url())
    return _keys


def use_supabase_keys(keys) -> None:
    """Swaps in the key source: the tests use a fixed key set, with no network."""
    global _keys
    _keys = keys


def _supabase_claims(token: str) -> dict:
    url = supabase_url()
    return jwt.decode(
        token,
        supabase_keys().key_for(token),
        algorithms=["ES256", "RS256", "EdDSA"],
        audience="authenticated",
        issuer=f"{url}/auth/v1",
        options={"require": ["exp", "sub", "aud", "iss"]},
    )


# ---------- The person on each request ----------

_known: dict[str, tuple[str, str]] = {}
_known_lock = threading.Lock()


def remember(person: Person) -> None:
    """Keeps the users table up to date with the person's email and name, writing only when
    either changed, so a renamed person's new name shows everywhere."""
    with _known_lock:
        if _known.get(person.id) == (person.email, person.name):
            return
    with get_engine().begin() as conn:
        stored = conn.execute(select(users.c.email, users.c.name).where(users.c.id == person.id)).first()
        if stored is None:
            now = utcnow()
            values = {"id": person.id, "email": person.email, "name": person.name}
            conn.execute(insert(users).values(**values, created_at=now, updated_at=now))
        elif tuple(stored) != (person.email, person.name):
            conn.execute(update(users).where(users.c.id == person.id).values(email=person.email, name=person.name))
    with _known_lock:
        _known[person.id] = (person.email, person.name)


def forget_everyone() -> None:
    """Empties the cache of people already in users (the tests start each from a fresh database)."""
    with _known_lock:
        _known.clear()


def _refuse() -> HTTPException:
    return HTTPException(status_code=401, detail=SIGN_IN_MESSAGE, headers={"WWW-Authenticate": "Bearer"})


def person_from_token(token: str) -> Person:
    try:
        claims = _local_claims(token) if auth_mode() == "local" else _supabase_claims(token)
    except jwt.PyJWKClientConnectionError as error:
        # Supabase's keys couldn't be fetched: not the person's fault, so not a signed-out 401,
        # which would end everyone's session. The browser treats 503 as "can't reach".
        raise HTTPException(status_code=503, detail=KEYS_UNAVAILABLE) from error
    except (jwt.PyJWTError, KeyError) as error:
        raise _refuse() from error
    return Person(id=str(claims["sub"]), email=claims.get("email") or "", name=name_from_claims(claims))


def current_person(authorization: Annotated[str | None, Header()] = None) -> Person:
    """The FastAPI dependency on every route but the open ones."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _refuse()
    person = person_from_token(token.strip())
    remember(person)
    return person
