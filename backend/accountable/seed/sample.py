"""The hand-written sample data, with every date worked out from `today`.

About 12 organizations, 40 contacts, 37 deals and 100 activities:

- Open deals in every stage, closing over the next three months, two of them late.
- Deals won and lost in each of the last 12 months, so the charts and the funnel have shape.
- Follow-ups overdue, due today, due in the next week, and some done.
- A stage history for every deal that fits its current stage.
"""

import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from sqlalchemy import Engine, insert

from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.positions import GAP
from accountable.seed.teammates import add_teammates, shared_out
from accountable.stages import FUNNEL_STAGES, OPEN_STAGES, USUAL_PROBABILITY

ORGANIZATIONS = [
    # key, name, industry, website, notes
    (
        "kestrel",
        "Kestrel Logistics",
        "Logistics",
        "kestrel-logistics.com",
        "Three warehouses in the Midlands. Buys yearly, in March.",
    ),
    ("pepper", "Pepper & Pine", "Hospitality", "pepperandpine.com", "Restaurant group, 9 sites and growing."),
    ("halden", "Halden Engineering", "Manufacturing", "haldeneng.com", "Precision parts. Long sales cycle, but loyal."),
    ("brightwater", "Brightwater Clinics", "Healthcare", "brightwaterclinics.com", None),
    ("marlow", "Marlow Studio", "Design", "marlow.studio", "Small team. Tom decides quickly."),
    (
        "orla",
        "Orla Schools Trust",
        "Education",
        "orlaschools.org",
        "Seven schools. Budgets are set in the summer term.",
    ),
    ("northwind", "Northwind Bakery", "Food and drink", "northwindbakery.com", None),
    ("cobalt", "Cobalt Freight", "Logistics", "cobaltfreight.com", None),
    (
        "juniper",
        "Juniper Legal",
        "Professional services",
        "juniperlegal.com",
        "Partners meet on the first Monday of the month.",
    ),
    ("larkspur", "Larkspur Hotels", "Hospitality", "larkspurhotels.com", None),
    ("fernhill", "Fernhill Dental", "Healthcare", "fernhilldental.com", None),
    ("summit", "Summit Outdoor", "Retail", "summitoutdoor.com", "Online shop plus four stores."),
]

CONTACTS = [
    # key, name, job title, organization key, status, phone
    ("dana", "Dana Okafor", "Operations director", "kestrel", "qualified", "+1 312 555 0141"),
    ("sam", "Sam Whitfield", "Warehouse manager", "kestrel", "lead", None),
    ("grace", "Grace Liu", "Finance lead", "kestrel", "customer", "+1 312 555 0187"),
    ("omar", "Omar Haddad", "Transport planner", "kestrel", "lead", None),
    ("priya", "Priya Shah", "Head of operations", "pepper", "qualified", "+1 415 555 0112"),
    ("leo", "Leo Marchetti", "Owner", "pepper", "customer", "+1 415 555 0190"),
    ("hannah", "Hannah Cole", "General manager", "pepper", "lead", None),
    ("marcus", "Marcus Hale", "Plant director", "halden", "qualified", "+1 216 555 0133"),
    ("ines", "Ines Duarte", "Procurement manager", "halden", "lead", None),
    ("kofi", "Kofi Mensah", "IT manager", "halden", "customer", None),
    ("yuki", "Yuki Tanaka", "Process engineer", "halden", "lead", None),
    ("lena", "Lena Ortiz", "Practice manager", "brightwater", "qualified", "+1 617 555 0124"),
    ("ravi", "Ravi Patel", "Medical director", "brightwater", "customer", None),
    ("joanna", "Joanna Kim", "Office manager", "brightwater", "lead", None),
    ("sarah", "Sarah Jones", "Finance manager", "brightwater", "lead", None),
    ("tom", "Tom Becker", "Founder", "marlow", "customer", "+1 503 555 0108"),
    ("elsa", "Elsa Lindqvist", "Studio manager", "marlow", "lead", None),
    ("owen", "Owen Price", "Business manager", "orla", "qualified", "+1 207 555 0166"),
    ("fatima", "Fatima Rahman", "IT lead", "orla", "customer", None),
    ("gareth", "Gareth Evans", "Head teacher", "orla", "lead", None),
    ("ana", "Ana Ruiz", "Owner", "northwind", "lead", "+1 720 555 0119"),
    ("ben", "Ben Carter", "Store manager", "northwind", "customer", None),
    ("mia", "Mia Novak", "Fleet manager", "cobalt", "customer", None),
    ("diego", "Diego Alvarez", "Operations lead", "cobalt", "lead", None),
    ("chloe", "Chloe Martin", "Chief financial officer", "cobalt", "qualified", None),
    ("nathan", "Nathan Brooks", "Managing partner", "juniper", "customer", "+1 202 555 0177"),
    ("sofia", "Sofia Rossi", "Practice manager", "juniper", "lead", None),
    ("liam", "Liam O'Connor", "IT consultant", "juniper", "qualified", None),
    ("amara", "Amara Obi", "General manager", "larkspur", "qualified", "+1 305 555 0153"),
    ("jonas", "Jonas Weber", "Revenue manager", "larkspur", "customer", None),
    ("lucy", "Lucy Grant", "Events manager", "larkspur", "lead", None),
    ("helen", "Helen Shaw", "Practice owner", "fernhill", "customer", None),
    ("arjun", "Arjun Mehta", "Office manager", "fernhill", "lead", None),
    ("rosa", "Rosa Delgado", "Retail director", "summit", "customer", None),
    ("ethan", "Ethan Wright", "Store manager", "summit", "lead", None),
    ("maya", "Maya Singh", "Ecommerce lead", "summit", "qualified", None),
    ("peter", "Peter Hughes", "Freelance consultant", None, "lead", None),
    ("zoe", "Zoe Adams", None, None, "lead", None),
    ("callum", "Callum Reid", "Buyer", None, "qualified", None),
    ("nina", "Nina Petrova", "Project manager", None, "lead", None),
]

# Open deals: name, organization, main contact, stage, value, close date in days from today
OPEN_DEALS = [
    ("Pilot licence", "brightwater", "lena", "new", 12_000, 71),
    ("Website redesign", "northwind", "ana", "new", 8_500, 56),
    ("Fleet tracking add-on", "kestrel", "dana", "new", 6_200, 41),
    ("Store rollout, phase 1", "pepper", "priya", "qualified", 24_500, -4),
    ("Annual support plan", "halden", "marcus", "qualified", 18_000, 46),
    ("Training package", "orla", "owen", "qualified", 9_800, 60),
    ("Warehouse scanners", "kestrel", "dana", "proposal", 42_000, 14),
    ("Patient portal", "brightwater", "lena", "proposal", 36_000, 35),
    ("Brand refresh", "marlow", "tom", "proposal", 14_500, -7),
    ("Three-year renewal", "halden", "marcus", "negotiation", 64_000, 7),
    ("Multi-site licence", "pepper", "priya", "negotiation", 31_000, 17),
    ("Guest wifi upgrade", "larkspur", "amara", "negotiation", 27_000, 28),
]

# Won deals: name, organization, main contact, value, months ago, day of the month
WON_DEALS = [
    ("Data migration", "orla", "fatima", 22_000, 0, 2),
    ("Consulting retainer", "marlow", "tom", 15_000, 1, 26),
    ("Dispatch software", "cobalt", "mia", 41_300, 2, 9),
    ("Booking system", "larkspur", "jonas", 18_400, 2, 21),
    ("Clinic scheduling", "fernhill", "helen", 26_500, 3, 14),
    ("Point-of-sale terminals", "summit", "rosa", 33_800, 4, 7),
    ("Case management", "juniper", "nathan", 29_000, 5, 18),
    ("Route planning", "kestrel", "grace", 37_500, 6, 11),
    ("Kitchen display screens", "pepper", "leo", 19_900, 7, 23),
    ("Maintenance contract", "halden", "kofi", 24_000, 8, 5),
    ("Online ordering", "northwind", "ben", 12_600, 9, 16),
    ("Records archive", "brightwater", "ravi", 30_200, 10, 8),
    ("Studio fit-out", "marlow", "tom", 16_800, 11, 19),
]

# Lost deals: name, organization, main contact, value, months ago, day, stage reached before it was lost
LOST_DEALS = [
    ("Point-of-sale upgrade", "northwind", "ben", 11_000, 0, 1, "proposal"),
    ("Fleet telematics", "cobalt", "diego", 28_000, 1, 12, "negotiation"),
    ("Loyalty app", "summit", "maya", 15_500, 2, 4, "qualified"),
    ("Document portal", "juniper", "sofia", 21_000, 3, 22, "proposal"),
    ("Patient kiosks", "fernhill", "arjun", 9_400, 4, 15, "new"),
    ("Conference AV", "larkspur", "lucy", 17_200, 5, 9, "proposal"),
    ("Parent app", "orla", "gareth", 13_000, 6, 27, "qualified"),
    ("Packaging redesign", "pepper", "hannah", 8_800, 7, 6, "negotiation"),
    ("Shop floor sensors", "halden", "ines", 46_000, 8, 13, "proposal"),
    ("Warehouse robotics", "kestrel", "sam", 52_000, 9, 20, "negotiation"),
    ("Rebrand", "brightwater", "joanna", 14_000, 10, 3, "qualified"),
    ("Photo library", "marlow", "elsa", 6_500, 11, 24, "new"),
]

# What gets said along the way, by stage. {deal} is the deal's name.
NOTES = {
    "new": [
        ("call", "Intro call about {deal}. Interested, wants numbers."),
        ("email", "Sent our overview and two case studies"),
        ("note", "Came in through the website contact form"),
    ],
    "qualified": [
        ("call", "Call: budget confirmed for {deal}"),
        ("email", "Email: shared the rough timeline"),
        ("note", "Decision maker is on board. Needs sign-off from finance."),
    ],
    "proposal": [
        ("email", "Email: sent the proposal for {deal}"),
        ("call", "Call: walked through the proposal, questions on support"),
        ("note", "Asked for a revised quote with a longer term"),
    ],
    "negotiation": [
        ("call", "Call: pricing and payment terms"),
        ("email", "Email: sent the revised quote"),
        ("note", "Legal is reviewing the contract"),
    ],
    "won": [("email", "Signed order form received for {deal}")],
    "lost": [("note", "Went with another supplier. Price was the main reason.")],
}

CONTACT_NOTES = [
    ("call", "Catch-up call. Things are going well."),
    ("email", "Sent the newsletter and an invite to the user day"),
    ("note", "Met at the regional trade show"),
    ("call", "Asked about next year's plans"),
    ("email", "Email: introduced our new support team"),
]

FOLLOW_UPS = [
    # On open deals' latest activities, by deal: days from today, done
    ("Store rollout, phase 1", -1, False, "Send the revised quote"),
    ("Brand refresh", -3, False, "Call about brand refresh scope"),
    ("Warehouse scanners", -4, False, "Chase the signed order form"),
    ("Patient portal", -9, False, "Book a demo for the clinic leads"),
    ("Three-year renewal", 0, False, "Confirm the renewal terms with Marcus"),
    ("Multi-site licence", 1, False, "Send the site list for the licence"),
    ("Annual support plan", 2, False, "Check the support hours they need"),
    ("Pilot licence", 3, False, "Follow up on the pilot start date"),
    ("Guest wifi upgrade", 5, False, "Arrange the site survey"),
    ("Training package", 7, False, "Send dates for the first session"),
    ("Website redesign", 12, False, "Share the first design ideas"),
    ("Fleet tracking add-on", 20, False, "Check in after their busy season"),
    ("Data migration", -20, True, "Confirm the go-live date"),
    ("Consulting retainer", -40, True, "Send the first monthly report"),
    ("Dispatch software", -60, True, "Arrange the training day"),
    ("Booking system", -45, True, "Check the integration is working"),
]


def _months_ago(today: date, months: int, day: int) -> date:
    """A day in an earlier month, never after today."""
    index = today.year * 12 + today.month - 1 - months
    year, month = index // 12, index % 12 + 1
    next_month = date(year + (month == 12), month % 12 + 1, 1)
    last_day = (next_month - timedelta(days=1)).day
    result = date(year, month, min(day, last_day))
    return min(result, today)


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


@dataclass
class Builder:
    """Collects rows, then writes them in one transaction."""

    today: date
    rng: random.Random = field(default_factory=lambda: random.Random(2026))
    orgs: list[dict] = field(default_factory=list)
    people: list[dict] = field(default_factory=list)
    deals: list[dict] = field(default_factory=list)
    changes: list[dict] = field(default_factory=list)
    notes: list[dict] = field(default_factory=list)

    def history(self, deal_id: int, path: list[str], start: datetime, end: datetime) -> None:
        """Stage changes along `path`, spread evenly from `start` to `end`."""
        steps = len(path)
        span = (end - start) / max(steps - 1, 1)
        previous = None
        for i, stage in enumerate(path):
            when = end if (i == steps - 1 and steps > 1) else start + span * i
            self.changes.append(
                {
                    "deal_id": deal_id,
                    "from_stage": previous,
                    "to_stage": stage,
                    "changed_at": when.replace(microsecond=0),
                }
            )
            previous = stage


def _path_to(stage: str, rng: random.Random) -> list[str]:
    """New up to `stage`, now and then skipping a step, as real deals do."""
    path = list(FUNNEL_STAGES[: FUNNEL_STAGES.index(stage) + 1])
    if len(path) >= 4 and rng.random() < 0.3:
        path.pop(rng.randrange(1, len(path) - 1))
    return path


def build(today: date) -> Builder:
    b = Builder(today)
    rng = b.rng
    org_ids = {}
    for i, (key, name, industry, website, notes) in enumerate(ORGANIZATIONS, start=1):
        org_ids[key] = i
        created = _at(today - timedelta(days=400 - i * 7), 10)
        b.orgs.append(
            {
                "id": i,
                "name": name,
                "industry": industry,
                "website": f"https://{website}",
                "notes": notes,
                "created_at": created,
                "updated_at": created,
            }
        )

    contact_ids = {}
    domains = {key: website for key, _n, _i, website, _notes in ORGANIZATIONS}
    customers = {c for *_x, c, _v, _m, _d in WON_DEALS}
    for i, (key, name, title, org, status, phone) in enumerate(CONTACTS, start=1):
        contact_ids[key] = i
        first = name.split()[0].lower()
        email = f"{first}@{domains[org]}" if org else f"{first}.{name.split()[-1].lower()}@mail.example"
        if key in customers:
            status = "customer"  # winning a deal makes its main contact a customer
        created = _at(today - timedelta(days=380 - i * 5), 11)
        b.people.append(
            {
                "id": i,
                "name": name,
                "email": email.replace("'", ""),
                "phone": phone,
                "job_title": title,
                "organization_id": org_ids.get(org),
                "status": status,
                "created_at": created,
                "updated_at": created,
            }
        )

    deal_id = 0
    positions = {stage: 0 for stage in (*OPEN_STAGES, "won", "lost")}

    def add_deal(name, org, contact, stage, value, close_date, created, path, last_change):
        nonlocal deal_id
        deal_id += 1
        positions[stage] += GAP
        b.deals.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": org_ids[org],
                "contact_id": contact_ids[contact],
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "position": positions[stage],
                "created_at": created,
                "updated_at": last_change,
            }
        )
        b.history(deal_id, path, created, last_change)
        return deal_id

    deal_info = {}
    for name, org, contact, stage, value, days in OPEN_DEALS:
        created = _at(today - timedelta(days=rng.randint(25, 80)), 9, 30)
        path = _path_to(stage, rng)
        last = _at(today - timedelta(days=rng.randint(2, 12)), 14, 10)
        new_id = add_deal(name, org, contact, stage, value, today + timedelta(days=days), created, path, last)
        deal_info[name] = (new_id, contact, stage, created, last)

    # Closed deals go in their columns newest first, as they would have been dropped there.
    # A won deal reached Negotiation; a lost one says how far it got.
    closed = [("won", *d, "negotiation") for d in WON_DEALS] + [("lost", *d) for d in LOST_DEALS]
    closed.sort(key=lambda d: _months_ago(today, d[5], d[6]), reverse=True)
    for stage, name, org, contact, value, months, day, reached in closed:
        close_date = _months_ago(today, months, day)
        created = _at(close_date - timedelta(days=rng.randint(30, 75)), 9, 0)
        path = _path_to(reached, rng) + [stage]
        last = _at(close_date, 15, 30)
        new_id = add_deal(name, org, contact, stage, value, close_date, created, path, last)
        deal_info[name] = (new_id, contact, stage, created, last)

    # Activities along each deal's way through the pipeline.
    for name, (d_id, contact, stage, created, last) in deal_info.items():
        reached = [c["to_stage"] for c in b.changes if c["deal_id"] == d_id]
        how_many = 2 if stage in OPEN_STAGES else 1  # closed deals also get a closing note below
        moments = sorted(rng.sample(range(1, 100), k=how_many))
        for n, pct in enumerate(moments):
            when = created + (last - created) * (pct / 100)
            step = reached[min(n, len(reached) - 1)]
            kind, text = rng.choice(NOTES[step])
            b.notes.append(
                {
                    "type": kind,
                    "description": text.format(deal=name),
                    "occurred_at": when.replace(microsecond=0, second=0),
                    "contact_id": contact_ids[contact] if n % 2 == 0 else None,
                    "deal_id": d_id,
                    "follow_up_date": None,
                    "done": False,
                }
            )
        if stage in ("won", "lost"):
            kind, text = NOTES[stage][0]
            b.notes.append(
                {
                    "type": kind,
                    "description": text.format(deal=name),
                    "occurred_at": last - timedelta(hours=1),
                    "contact_id": None,
                    "deal_id": d_id,
                    "follow_up_date": None,
                    "done": False,
                }
            )

    # Contact-only activities.
    for i, key in enumerate(list(contact_ids)[::3]):
        kind, text = CONTACT_NOTES[i % len(CONTACT_NOTES)]
        when = _at(today - timedelta(days=rng.randint(1, 120)), 10 + i % 7, (i * 13) % 60)
        b.notes.append(
            {
                "type": kind,
                "description": text,
                "occurred_at": when,
                "contact_id": contact_ids[key],
                "deal_id": None,
                "follow_up_date": None,
                "done": False,
            }
        )

    # Follow-ups.
    for n, (deal_name, days, done, text) in enumerate(FOLLOW_UPS):
        d_id, contact, _stage, _created, _last = deal_info[deal_name]
        due = today + timedelta(days=days)
        # Logged before today and before the due date, at different times of day.
        logged = _at(min(today - timedelta(days=1 + n % 5), due - timedelta(days=3)), 9 + n % 8, (n * 17) % 60)
        b.notes.append(
            {
                "type": "note",
                "description": text,
                "occurred_at": logged,
                "contact_id": contact_ids[contact],
                "deal_id": d_id,
                "follow_up_date": today + timedelta(days=days),
                "done": done,
            }
        )
    # A follow-up on a contact with no deal, and one recent call logged yesterday.
    b.notes.append(
        {
            "type": "call",
            "description": "Ask Callum about the spring order",
            "occurred_at": _at(today - timedelta(days=8), 16),
            "contact_id": contact_ids["callum"],
            "deal_id": None,
            "follow_up_date": today - timedelta(days=2),
            "done": False,
        }
    )
    b.notes.append(
        {
            "type": "call",
            "description": "Call: scanner options and pricing",
            "occurred_at": _at(today - timedelta(days=1), 15, 20),
            "contact_id": contact_ids["dana"],
            "deal_id": deal_info["Warehouse scanners"][0],
            "follow_up_date": None,
            "done": False,
        }
    )
    for note in b.notes:
        note["created_at"] = note["updated_at"] = note["occurred_at"]
    return b


def write(engine: Engine, b: Builder) -> None:
    """Writes the rows in one transaction, with the made-up teammates as who added and last
    changed each record."""
    with engine.begin() as conn:
        add_teammates(conn)
        for table, rows in (
            (organizations, b.orgs),
            (contacts, b.people),
            (deals, b.deals),
            (stage_changes, b.changes),
            (activities, b.notes),
        ):
            if table is not stage_changes:
                rows = [{**row, **shared_out(i)} for i, row in enumerate(rows)]
            if rows:
                conn.execute(insert(table), rows)


def load_sample(engine: Engine, today: date | None = None) -> None:
    write(engine, build(today or date.today()))
