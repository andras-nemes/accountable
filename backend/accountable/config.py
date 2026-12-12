"""Settings that come from the environment.

Two ways to run: `ACCOUNTABLE_AUTH=local` (set only by `npm run dev` and the tests) signs in as a
made-up teammate on the local SQLite file. Unset, Accountable signs in with Supabase and keeps its
data in Supabase's Postgres, and needs the three Supabase settings.
"""

import os
from pathlib import Path
from typing import Literal

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"

SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


class SettingsError(RuntimeError):
    """The settings don't allow Accountable to start. The message names settings, never values."""


def db_path() -> Path:
    """The SQLite file. `ACCOUNTABLE_DB` overrides the default `data/accountable.db`."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value).resolve() if value else DEFAULT_DB


def database_url() -> str | None:
    """Supabase's Postgres, through its session pooler. None means the local SQLite file."""
    return os.environ.get("DATABASE_URL") or None


def auth_mode() -> Literal["local", "supabase"]:
    return "local" if os.environ.get("ACCOUNTABLE_AUTH") == "local" else "supabase"


def supabase_url() -> str:
    return os.environ.get("SUPABASE_URL", "").rstrip("/")


def supabase_publishable_key() -> str:
    return os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")


def static_dir() -> Path | None:
    """The built frontend, served by FastAPI under `npm start` and on Render."""
    value = os.environ.get("ACCOUNTABLE_STATIC")
    return Path(value).resolve() if value else None


def check_settings() -> None:
    """Refuses to start when the settings could put local sign-in on the web, or when signing
    in with Supabase is missing a setting."""
    if auth_mode() == "local":
        if database_url():
            raise SettingsError(
                "Local sign-in only runs on the local database file. Unset DATABASE_URL, or unset ACCOUNTABLE_AUTH."
            )
        if os.environ.get("RENDER"):  # Render sets it on every service
            raise SettingsError("Local sign-in never runs on Render. Unset ACCOUNTABLE_AUTH.")
        return
    missing = [name for name in SUPABASE_SETTINGS if not os.environ.get(name)]
    if missing:
        raise SettingsError(f"Accountable needs these settings to sign in with Supabase: {', '.join(missing)}.")


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))


def is_default_db(path: Path) -> bool:
    return Path(path).resolve() == DEFAULT_DB.resolve()
