"""Contact and deal timelines."""

TODAY = "2026-12-05"


def post(client, path, **body):
    response = client.post(f"/api/{path}?today={TODAY}", json=body)
    assert response.status_code in (200, 201), response.json()
    return response.json()


def kinds_and_text(entries):
    return [(e["kind"], e["description"]) for e in entries]


def test_newest_first(client):
    contact = post(client, "contacts", name="Dana Okafor")
    for when, text in [
        ("2026-12-01T09:00:00Z", "first"),
        ("2026-12-03T09:00:00Z", "third"),
        ("2026-12-02T09:00:00Z", "second"),
    ]:
        post(client, "activities", type="note", description=text, occurred_at=when, contact_id=contact["id"])
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert [e["description"] for e in timeline] == ["third", "second", "first"]


def test_a_deal_activity_shows_in_its_main_contacts_timeline_and_follows_the_deal(client):
    dana = post(client, "contacts", name="Dana Okafor")
    lena = post(client, "contacts", name="Lena Ortiz")
    deal = post(client, "deals", name="Warehouse scanners", stage="new", value=42000, contact_id=dana["id"])
    activity = post(
        client,
        "activities",
        type="call",
        description="Called about the quote",
        occurred_at="2026-12-04T10:00:00Z",
        deal_id=deal["id"],
    )

    deal_timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["id"] for e in deal_timeline if e["kind"] == "activity"] == [activity["id"]]
    dana_timeline = client.get(f"/api/contacts/{dana['id']}/timeline").json()
    assert [e["id"] for e in dana_timeline if e["kind"] == "activity"] == [activity["id"]]
    assert dana_timeline[0]["deal"] == {"id": deal["id"], "name": "Warehouse scanners"}

    client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"contact_id": lena["id"]})
    assert [e for e in client.get(f"/api/contacts/{dana['id']}/timeline").json() if e["kind"] == "activity"] == []
    lena_timeline = client.get(f"/api/contacts/{lena['id']}/timeline").json()
    assert [e["id"] for e in lena_timeline if e["kind"] == "activity"] == [activity["id"]]


def test_stage_changes_appear_in_both_timelines(client):
    dana = post(client, "contacts", name="Dana Okafor")
    deal = post(client, "deals", name="Warehouse scanners", stage="proposal", value=42000, contact_id=dana["id"])
    # Creation isn't shown.
    assert client.get(f"/api/deals/{deal['id']}/timeline").json() == []

    post(client, f"deals/{deal['id']}/move", stage="negotiation")
    deal_timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    contact_timeline = client.get(f"/api/contacts/{dana['id']}/timeline").json()
    expected = [("stage_change", "Moved from Proposal to Negotiation")]
    assert kinds_and_text(deal_timeline) == expected
    assert kinds_and_text(contact_timeline) == expected
    assert deal_timeline[0]["from_stage"] == "proposal" and deal_timeline[0]["to_stage"] == "negotiation"


def test_contact_activities_and_deal_activities_mix(client):
    dana = post(client, "contacts", name="Dana Okafor")
    deal = post(client, "deals", name="Scanners", stage="new", value=1, contact_id=dana["id"])
    post(
        client,
        "activities",
        type="email",
        description="On the contact",
        occurred_at="2026-12-01T09:00:00Z",
        contact_id=dana["id"],
    )
    post(
        client,
        "activities",
        type="note",
        description="On the deal",
        occurred_at="2026-12-02T09:00:00Z",
        deal_id=deal["id"],
    )
    post(
        client,
        "activities",
        type="call",
        description="On both",
        occurred_at="2026-12-03T09:00:00Z",
        contact_id=dana["id"],
        deal_id=deal["id"],
    )
    timeline = client.get(f"/api/contacts/{dana['id']}/timeline").json()
    assert [e["description"] for e in timeline] == ["On both", "On the deal", "On the contact"]
    deal_timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["description"] for e in deal_timeline] == ["On both", "On the deal"]
