"""Loads the test data shared with the frontend's tests."""

import json
from pathlib import Path

TESTDATA = Path(__file__).resolve().parents[2] / "testdata"


def _expand(value):
    if isinstance(value, dict) and set(value) == {"$repeat"}:
        text, count = value["$repeat"]
        return text * count
    if isinstance(value, dict):
        return {k: _expand(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_expand(v) for v in value]
    return value


def load(name: str):
    return _expand(json.loads((TESTDATA / name).read_text(encoding="utf-8")))
