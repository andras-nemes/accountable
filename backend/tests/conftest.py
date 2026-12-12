"""A fresh database for each test, in a temporary folder. Never the user's own, never Supabase,
and never the network: every test signs in locally, as a made-up teammate."""

import ipaddress
import shutil
import socket

import pytest
from fastapi.testclient import TestClient

from accountable.config import SUPABASE_SETTINGS, is_default_db

PRIYA = "local-priya"


def guard_test_db(path) -> None:
    """Refuses to run a test against data/accountable.db."""
    if is_default_db(path):
        raise RuntimeError("Tests must never use data/accountable.db")


class NetworkUsed(RuntimeError):
    """A test tried to reach another computer."""


def _is_loopback(address) -> bool:
    host = address[0] if isinstance(address, tuple) else address
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return host == "localhost"


_real_connect = socket.socket.connect


def _guarded_connect(self, address):
    # The event loop's own socket pair on Windows connects to 127.0.0.1, so loopback is allowed.
    if self.family in (socket.AF_INET, socket.AF_INET6) and not _is_loopback(address):
        raise NetworkUsed(f"A test tried to connect to {address}")
    return _real_connect(self, address)


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    monkeypatch.setattr(socket.socket, "connect", _guarded_connect)


@pytest.fixture(autouse=True)
def test_db(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    guard_test_db(path)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    monkeypatch.setenv("ACCOUNTABLE_AUTH", "local")
    for name in (*SUPABASE_SETTINGS, "ACCOUNTABLE_STATIC", "RENDER"):
        monkeypatch.delenv(name, raising=False)
    from accountable import auth

    auth.forget_everyone()
    yield path


def bearer(user_id: str = PRIYA) -> dict:
    from accountable.auth import local_token

    return {"Authorization": f"Bearer {local_token(user_id)}"}


@pytest.fixture
def client(engine):
    """The API against an empty database, signed in as Priya Shah. The tables exist already, so
    startup doesn't load the sample data (test_seed.py checks that a new database gets it)."""
    from accountable.main import app

    with TestClient(app, headers=bearer()) as c:
        yield c


@pytest.fixture
def anonymous_client(engine):
    """The API with no token at all."""
    from accountable.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """A database with the tables and the made-up teammates, made once by the migrations. Each test
    gets a copy, which is much quicker than running the migrations again."""
    from accountable.db import dispose_engine, get_engine, migrate
    from accountable.seed.teammates import add_teammates

    path = tmp_path_factory.mktemp("template") / "template.db"
    engine = get_engine(path)
    migrate(engine)
    with engine.begin() as conn:
        add_teammates(conn)
    dispose_engine(path)  # closing the last connection writes everything into the file
    return path


@pytest.fixture
def engine(test_db, template_db):
    from accountable.db import dispose_engine, get_engine

    shutil.copyfile(template_db, test_db)
    eng = get_engine(test_db)
    yield eng
    dispose_engine(test_db)
