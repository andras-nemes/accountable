"""A fresh database for each test, in a temporary folder. Never the user's own."""

import shutil

import pytest
from fastapi.testclient import TestClient

from accountable.config import is_default_db


def guard_test_db(path) -> None:
    """Refuses to run a test against data/accountable.db."""
    if is_default_db(path):
        raise RuntimeError("Tests must never use data/accountable.db")


@pytest.fixture(autouse=True)
def test_db(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    guard_test_db(path)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    yield path


@pytest.fixture
def client(engine):
    """The API against an empty database. The tables exist already, so startup doesn't
    load the sample data (test_seed.py checks that a new database gets it)."""
    from accountable.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """An empty database with the tables, made once. Each test gets a copy, which is much
    quicker than creating the tables and indexes again."""
    from accountable.db import create_all, dispose_engine, get_engine

    path = tmp_path_factory.mktemp("template") / "template.db"
    create_all(get_engine(path))
    dispose_engine(path)  # closing the last connection writes everything into the file
    return path


@pytest.fixture
def engine(test_db, template_db):
    from accountable.db import dispose_engine, get_engine

    shutil.copyfile(template_db, test_db)
    eng = get_engine(test_db)
    yield eng
    dispose_engine(test_db)
