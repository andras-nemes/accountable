"""Starting up: the settings that refuse to start, so local sign-in can never reach the web, and
the built frontend served under `npm start` and on Render."""

import pytest
from fastapi.testclient import TestClient

from accountable import auth
from accountable.config import SettingsError, check_settings

from .conftest import bearer

SECRET_LOOKING = "sb_publishable_do_not_print_me"


def supabase_mode(monkeypatch, **settings):
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    for name, value in settings.items():
        monkeypatch.setenv(name, value)


def test_against_supabase_a_missing_setting_is_named_and_no_value_is_shown(monkeypatch):
    supabase_mode(monkeypatch, SUPABASE_PUBLISHABLE_KEY=SECRET_LOOKING)
    with pytest.raises(SettingsError) as refused:
        check_settings()
    assert "DATABASE_URL" in str(refused.value) and "SUPABASE_URL" in str(refused.value)
    assert SECRET_LOOKING not in str(refused.value)


def test_local_sign_in_refuses_to_start_with_a_database_address(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example.com:5432/postgres")
    with pytest.raises(SettingsError, match="Local sign-in only runs on the local database file"):
        check_settings()


def test_local_sign_in_refuses_to_start_on_render(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(SettingsError, match="never runs on Render"):
        check_settings()


def test_the_app_wont_start_without_the_settings(engine, monkeypatch):
    supabase_mode(monkeypatch)
    from accountable.main import create_app

    with pytest.raises(SettingsError), TestClient(create_app()):
        pass


class NoKeys:
    def check(self):
        raise RuntimeError("The JWKS endpoint did not contain any signing keys")


def test_the_app_wont_start_when_the_project_has_no_signing_keys(monkeypatch):
    supabase_mode(
        monkeypatch,
        DATABASE_URL="postgresql://someone@db.example.com:5432/postgres",
        SUPABASE_URL="https://testproject.supabase.co",
        SUPABASE_PUBLISHABLE_KEY=SECRET_LOOKING,
    )
    auth.use_supabase_keys(NoKeys())
    from accountable.main import check_startup

    try:
        with pytest.raises(SettingsError, match="signing keys"):
            check_startup()
    finally:
        auth.use_supabase_keys(None)


def test_with_supabase_settings_present_local_sign_in_still_never_connects(engine, monkeypatch):
    """The network guard fails any connection, so this passing means nothing reached Supabase."""
    monkeypatch.setenv("SUPABASE_URL", "https://testproject.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", SECRET_LOOKING)
    from accountable.main import create_app

    with TestClient(create_app(), headers=bearer()) as client:
        assert client.get("/api/settings").json()["auth"] == "local"
        assert client.get("/api/organizations").status_code == 200


def test_the_built_frontend_is_served_with_its_addresses(engine, monkeypatch, tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>Accountable</title>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("not for the web", encoding="utf-8")
    monkeypatch.setenv("ACCOUNTABLE_STATIC", str(dist))
    from accountable.main import create_app

    client = TestClient(create_app())
    assert "Accountable" in client.get("/pipeline").text
    assert "Accountable" in client.get("/deals/12").text
    assert client.get("/assets/app.js").text == "console.log('app')"
    assert "not for the web" not in client.get("/../secret.txt").text
    # Under /api it's never the frontend: signed out, everything is refused, even an unknown address.
    assert client.get("/api/nothing-here").status_code == 401
    assert client.get("/api/nothing-here", headers=bearer()).status_code == 404
    assert client.get("/api/organizations").status_code == 401
