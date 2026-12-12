"""The made-up teammates: who signs in locally (`npm run dev`, the tests), and who added the sample
data. On Supabase they're names only, with no account, so nobody can sign in as them there."""

from sqlalchemy import Connection, insert, select

from accountable.db import users, utcnow

TEAMMATES = (
    {"id": "local-priya", "name": "Priya Shah", "email": "priya.shah@example.com"},
    {"id": "local-tom", "name": "Tom Ellis", "email": "tom.ellis@example.com"},
    {"id": "local-ana", "name": "Ana Costa", "email": "ana.costa@example.com"},
)
TEAMMATE_IDS = tuple(teammate["id"] for teammate in TEAMMATES)
PRIYA = TEAMMATE_IDS[0]


def add_teammates(conn: Connection) -> None:
    """Adds any teammate not yet in users."""
    present = set(conn.execute(select(users.c.id).where(users.c.id.in_(TEAMMATE_IDS))).scalars())
    now = utcnow()
    missing = [{**t, "created_at": now, "updated_at": now} for t in TEAMMATES if t["id"] not in present]
    if missing:
        conn.execute(insert(users), missing)


def shared_out(index: int) -> dict:
    """Who added a sample record and who last changed it: the teammates take turns, and every
    fourth record was last changed by the next one."""
    added = TEAMMATE_IDS[index % len(TEAMMATE_IDS)]
    changed = TEAMMATE_IDS[(index + 1) % len(TEAMMATE_IDS)] if index % 4 == 3 else added
    return {"created_by": added, "updated_by": changed}
