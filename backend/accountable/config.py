"""Settings that come from the environment."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    """The SQLite file. `ACCOUNTABLE_DB` overrides the default `data/accountable.db`."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value).resolve() if value else DEFAULT_DB


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))


def is_default_db(path: Path) -> bool:
    return Path(path).resolve() == DEFAULT_DB.resolve()
