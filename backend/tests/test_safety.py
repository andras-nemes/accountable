"""The tests never touch the user's own database."""

import pytest

from accountable.config import DEFAULT_DB, db_path

from .conftest import guard_test_db


def test_the_guard_refuses_the_real_database():
    with pytest.raises(RuntimeError):
        guard_test_db(DEFAULT_DB)


def test_each_test_uses_a_temporary_database(test_db):
    assert db_path() == test_db.resolve()
    assert db_path() != DEFAULT_DB.resolve()
    assert "data" not in test_db.parent.parts[-1:]
