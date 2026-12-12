"""Who's asking: the session token on every API request, checked here.

With Supabase, the token is checked against the project's cached public signing keys, its audience
and its issuer, so a token from another project fails. Locally, a made-up
teammate's token is signed with a key kept next to the local database file. Either way the person
comes from the token and never from anything else in the request.
"""

import secrets
import threading
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

import jwt
from fastapi import Header, HTTPException, Request
from sqlalchemy import Connection, and_, case, or_, select
from sqlalchemy.dialects import postgresql, sqlite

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
    issued_at: int | None = None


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


KEY_LIST_MINUTES = 5


class SupabaseKeys:
    """The project's public signing keys. PyJWT keeps the key list for a few minutes and fetches
    it again after that. Single keys aren't cached apart from it (`cache_keys`), since that cache
    never expires: a key revoked in Supabase stops working once the list is fetched again."""

    def __init__(self, url: str) -> None:
        self.client = jwt.PyJWKClient(
            f"{url}/auth/v1/.well-known/jwks.json", cache_keys=False, cache_jwk_set=True, lifespan=KEY_LIST_MINUTES * 60
        )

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
        options={"require": ["exp", "sub", "aud", "iss", "iat"]},
    )


# ---------- The person on each request ----------

_known: dict[str, Person] = {}
_known_lock = threading.Lock()


def _write_user(conn: Connection, person: Person, newer, changed) -> None:
    now = utcnow()
    statement = (sqlite.insert(users) if conn.dialect.name == "sqlite" else postgresql.insert(users)).values(
        id=person.id,
        email=person.email,
        name=person.name,
        identity_issued_at=person.issued_at,
        created_at=now,
        updated_at=now,
    )
    conn.execute(
        statement.on_conflict_do_update(
            index_elements=[users.c.id],
            set_={
                "email": person.email,
                "name": person.name,
                "identity_issued_at": person.issued_at,
                "updated_at": case((changed, now), else_=users.c.updated_at),
            },
            where=newer,
        )
    )


def _sync_user(person: Person) -> Person:
    """Keep the freshest verified identity even when requests arrive out of order."""
    changed = or_(users.c.email != person.email, users.c.name != person.name)
    no_issued_at = users.c.identity_issued_at.is_(None)
    if person.issued_at is None:
        newer = and_(no_issued_at, changed)
    else:
        newer = or_(no_issued_at, users.c.identity_issued_at < person.issued_at)
    profile = select(users.c.email, users.c.name).where(users.c.id == person.id)
    with get_engine().begin() as conn:
        stored = conn.execute(profile.add_columns(newer.label("should_write"))).first()
        if stored is None or stored.should_write:
            _write_user(conn, person, newer, changed)
            stored = conn.execute(profile).one()
    return Person(person.id, stored.email, stored.name, person.issued_at)


def remember(person: Person) -> Person:
    """Made-up teammate profiles are fixed. Supabase identities may change in another process."""
    if person.issued_at is not None:
        return _sync_user(person)
    with _known_lock:
        if _known.get(person.id) == person:
            return person
    current = _sync_user(person)
    with _known_lock:
        _known[person.id] = current
    return current


def forget_everyone() -> None:
    """Empties the cache of people already in users (the tests start each from a fresh database)."""
    with _known_lock:
        _known.clear()


def _refuse() -> HTTPException:
    return HTTPException(status_code=401, detail=SIGN_IN_MESSAGE, headers={"WWW-Authenticate": "Bearer"})


def person_from_token(token: str) -> Person:
    local = auth_mode() == "local"
    try:
        claims = _local_claims(token) if local else _supabase_claims(token)
        issued_at = None if local else int(claims["iat"])
    except jwt.PyJWKClientConnectionError as error:
        # Supabase's keys couldn't be fetched: not the person's fault, so not a signed-out 401,
        # which would end everyone's session. The browser treats 503 as "can't reach".
        raise HTTPException(status_code=503, detail=KEYS_UNAVAILABLE) from error
    except (jwt.PyJWTError, KeyError, TypeError, ValueError, OverflowError) as error:
        raise _refuse() from error
    return Person(
        id=str(claims["sub"]), email=claims.get("email") or "", name=name_from_claims(claims), issued_at=issued_at
    )


def person_for_header(authorization: str | None) -> Person:
    """The person in an `Authorization: Bearer <token>` header, checked and remembered."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _refuse()
    return remember(person_from_token(token.strip()))


def current_person(request: Request, authorization: Annotated[str | None, Header()] = None) -> Person:
    """The FastAPI dependency on every route but the open ones. The app's middleware has usually
    checked the token already, before the body is read; this checks it again if not."""
    known = getattr(request.state, "person", None)
    return known if isinstance(known, Person) else person_for_header(authorization)
