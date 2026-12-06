"""Generated performance data: about 5,000 contacts, 2,000 deals and 20,000 activities.

Made from a fixed random seed, so every run gives the same data.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Engine

from accountable.positions import GAP
from accountable.seed.sample import Builder, _path_to, write
from accountable.stages import USUAL_PROBABILITY

ORGANIZATIONS = 500
CONTACTS = 5_000
DEALS = 2_000
ACTIVITIES = 20_000

FIRST = [
    "Ada",
    "Ben",
    "Chloe",
    "Dana",
    "Elsa",
    "Femi",
    "Grace",
    "Hugo",
    "Ines",
    "Jonas",
    "Kofi",
    "Lena",
    "Mia",
    "Nathan",
    "Owen",
    "Priya",
    "Quinn",
    "Ravi",
    "Sofia",
    "Tom",
    "Uma",
    "Victor",
    "Wen",
    "Xavier",
    "Yuki",
    "Zoe",
]
LAST = [
    "Okafor",
    "Shah",
    "Hale",
    "Ortiz",
    "Becker",
    "Price",
    "Ruiz",
    "Novak",
    "Brooks",
    "Obi",
    "Shaw",
    "Delgado",
    "Liu",
    "Patel",
    "Kim",
    "Weber",
    "Grant",
    "Mehta",
    "Singh",
    "Adams",
    "Reid",
    "Petrova",
    "Tanaka",
    "Evans",
]
WORDS = [
    "Kestrel",
    "Juniper",
    "Cobalt",
    "Larkspur",
    "Fernhill",
    "Summit",
    "Halden",
    "Marlow",
    "Orla",
    "Northwind",
    "Brightwater",
    "Pepper",
    "Granite",
    "Harbour",
    "Meadow",
    "Silver",
    "Oak",
    "Willow",
    "Copper",
    "Falcon",
]
KINDS = ["Logistics", "Foods", "Engineering", "Clinics", "Studio", "Schools", "Hotels", "Legal", "Dental", "Outdoor"]
INDUSTRIES = [
    "Logistics",
    "Food and drink",
    "Manufacturing",
    "Healthcare",
    "Design",
    "Education",
    "Hospitality",
    "Professional services",
    "Retail",
    "Construction",
]
TITLES = [
    "Operations director",
    "Office manager",
    "Owner",
    "Finance lead",
    "IT manager",
    "Buyer",
    "Founder",
    "General manager",
    "Procurement manager",
    "Practice manager",
]
PRODUCTS = [
    "Warehouse scanners",
    "Support plan",
    "Licence renewal",
    "Training package",
    "Data migration",
    "Booking system",
    "Website redesign",
    "Fleet tracking",
    "Patient portal",
    "Point-of-sale upgrade",
]
DESCRIPTIONS = [
    "Call about pricing",
    "Sent the proposal",
    "Talked through the contract",
    "Intro call",
    "Sent case studies",
    "Asked for a revised quote",
    "Catch-up call",
    "Followed up on the demo",
]


def _at(day: date, rng: random.Random) -> datetime:
    return datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 15, 30, 45])))


def build_large(today: date) -> Builder:
    rng = random.Random(5150)
    b = Builder(today, rng)
    for i in range(1, ORGANIZATIONS + 1):
        name = f"{rng.choice(WORDS)} {rng.choice(KINDS)} {i}"
        created = _at(today - timedelta(days=rng.randint(200, 900)), rng)
        b.orgs.append(
            {
                "id": i,
                "name": name,
                "industry": rng.choice(INDUSTRIES),
                "notes": None,
                "website": f"https://{name.lower().replace(' ', '')}.example.com",
                "created_at": created,
                "updated_at": created,
            }
        )
    for i in range(1, CONTACTS + 1):
        name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
        created = _at(today - timedelta(days=rng.randint(10, 800)), rng)
        b.people.append(
            {
                "id": i,
                "name": name,
                "email": f"{name.lower().replace(' ', '.')}.{i}@mail.example",
                "phone": None,
                "job_title": rng.choice(TITLES),
                "organization_id": rng.randint(1, ORGANIZATIONS) if rng.random() < 0.92 else None,
                "status": rng.choices(["lead", "qualified", "customer"], [5, 3, 2])[0],
                "created_at": created,
                "updated_at": created,
            }
        )

    stages = rng.choices(["new", "qualified", "proposal", "negotiation", "won", "lost"], [5, 5, 5, 5, 50, 30], k=DEALS)
    closed_deals = []
    position = {s: 0 for s in USUAL_PROBABILITY}
    for i, stage in enumerate(stages, start=1):
        contact = rng.randint(1, CONTACTS)
        created_day = today - timedelta(days=rng.randint(5, 700))
        created = _at(created_day, rng)
        if stage in ("won", "lost"):
            close_date = min(today, created_day + timedelta(days=rng.randint(10, 120)))
            path = _path_to(rng.choice(["new", "qualified", "proposal", "negotiation"]), rng) + [stage]
            last = _at(close_date, rng)
            closed_deals.append((close_date, i))
        else:
            close_date = today + timedelta(days=rng.randint(-30, 120))
            path = _path_to(stage, rng)
            last = created + (datetime.combine(today, time(8)) - created) * rng.random()
        if stage == "won":
            b.people[contact - 1]["status"] = "customer"
        position[stage] += GAP
        b.deals.append(
            {
                "id": i,
                "name": f"{rng.choice(PRODUCTS)} {i}",
                "organization_id": b.people[contact - 1]["organization_id"],
                "contact_id": contact,
                "stage": stage,
                "value": rng.randint(10, 900) * 100,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "position": position[stage],
                "created_at": created,
                "updated_at": last,
            }
        )
        b.history(i, path, created, max(last, created))

    # Closed columns: the most recently closed at the top.
    for rank, (_day, deal_id) in enumerate(sorted(closed_deals, reverse=True), start=1):
        b.deals[deal_id - 1]["position"] = rank * GAP

    for _ in range(ACTIVITIES):
        on_deal = rng.random() < 0.5
        when = _at(today - timedelta(days=rng.randint(1, 700)), rng)
        follow_up = None
        done = False
        if rng.random() < 0.03:
            follow_up = today + timedelta(days=rng.randint(-20, 30))
            done = follow_up < today and rng.random() < 0.8
        b.notes.append(
            {
                "type": rng.choice(["note", "call", "email"]),
                "description": rng.choice(DESCRIPTIONS),
                "occurred_at": when,
                "contact_id": None if on_deal else rng.randint(1, CONTACTS),
                "deal_id": rng.randint(1, DEALS) if on_deal else None,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": when,
                "updated_at": when,
            }
        )
    return b


def load_large(engine: Engine, today: date | None = None) -> None:
    write(engine, build_large(today or date.today()))
