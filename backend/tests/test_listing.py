"""Search, sort and paging for the three tables, done by the backend."""

import pytest

TODAY = "2026-12-05"


@pytest.fixture
def data(client):
    def post(path, **body):
        response = client.post(f"/api/{path}?today={TODAY}", json=body)
        assert response.status_code == 201, response.json()
        return response.json()

    kestrel = post("organizations", name="Kestrel Logistics", industry="Logistics", website="kestrel.com")
    marlow = post("organizations", name="marlow Studio", industry="Design", website="marlow.studio")
    orla = post("organizations", name="Orla Schools Trust", industry="Education")
    dana = post(
        "contacts",
        name="Dana Okafor",
        email="dana@kestrel.com",
        job_title="Operations lead",
        organization_id=kestrel["id"],
        status="customer",
    )
    tom = post(
        "contacts",
        name="Tom Becker",
        email="tom@marlow.studio",
        job_title="Founder",
        organization_id=marlow["id"],
        status="qualified",
    )
    post("contacts", name="ana Ruiz", email="ana@example.com", job_title="Buyer", status="lead")
    post("contacts", name="Owen Price", job_title="Bursar", organization_id=orla["id"], status="lead")
    post(
        "deals",
        name="Warehouse scanners",
        stage="proposal",
        value=42000,
        organization_id=kestrel["id"],
        contact_id=dana["id"],
        close_date="2026-12-19",
    )
    post(
        "deals", name="Fleet tracking", stage="new", value=6200, organization_id=kestrel["id"], close_date="2027-01-15"
    )
    post(
        "deals",
        name="Brand refresh",
        stage="negotiation",
        value=14500,
        organization_id=marlow["id"],
        contact_id=tom["id"],
        close_date="2026-11-28",
    )
    post("deals", name="Consulting retainer", stage="won", value=15000, organization_id=marlow["id"])
    post("deals", name="No date yet", stage="qualified", value=100)
    return client


def names(response):
    assert response.status_code == 200, response.json()
    return [row["name"] for row in response.json()["items"]]


def test_search_each_table_ignoring_case(data):
    assert names(data.get("/api/organizations?q=LOGISTICS")) == ["Kestrel Logistics"]
    assert names(data.get("/api/organizations?q=marlow.studio")) == ["marlow Studio"]
    assert names(data.get("/api/contacts?q=founder")) == ["Tom Becker"]
    assert names(data.get("/api/contacts?q=KESTREL")) == ["Dana Okafor"]  # by email and organization
    assert names(data.get("/api/contacts?q=schools")) == ["Owen Price"]  # by organization name
    assert names(data.get(f"/api/deals?q=marlow&today={TODAY}")) == ["Brand refresh", "Consulting retainer"]
    assert names(data.get(f"/api/deals?q=okafor&today={TODAY}")) == ["Warehouse scanners"]  # by contact name


def test_search_treats_wildcards_as_text(data):
    assert names(data.get("/api/organizations?q=%25")) == []
    assert names(data.get("/api/organizations?q=_")) == []


def test_default_sorts(data):
    assert names(data.get("/api/organizations")) == ["Kestrel Logistics", "marlow Studio", "Orla Schools Trust"]
    assert names(data.get("/api/contacts")) == ["ana Ruiz", "Dana Okafor", "Owen Price", "Tom Becker"]
    # Close date, soonest first, with no date last. The deal created in Won closed today.
    assert names(data.get(f"/api/deals?today={TODAY}")) == [
        "Brand refresh",
        "Consulting retainer",
        "Warehouse scanners",
        "Fleet tracking",
        "No date yet",
    ]


@pytest.mark.parametrize(
    "table,column,asc",
    [
        ("organizations", "name", ["Kestrel Logistics", "marlow Studio", "Orla Schools Trust"]),
        ("organizations", "industry", ["marlow Studio", "Orla Schools Trust", "Kestrel Logistics"]),
        ("organizations", "contacts", None),
        ("organizations", "open_deals", None),
        ("organizations", "open_value", None),
        ("organizations", "website", None),
        ("contacts", "name", ["ana Ruiz", "Dana Okafor", "Owen Price", "Tom Becker"]),
        ("contacts", "organization", None),
        ("contacts", "job_title", ["Owen Price", "ana Ruiz", "Tom Becker", "Dana Okafor"]),
        ("contacts", "email", None),
        ("contacts", "phone", None),
        ("contacts", "status", ["ana Ruiz", "Owen Price", "Tom Becker", "Dana Okafor"]),
        ("deals", "name", None),
        ("deals", "organization", None),
        ("deals", "contact", None),
        (
            "deals",
            "stage",
            ["Fleet tracking", "No date yet", "Warehouse scanners", "Brand refresh", "Consulting retainer"],
        ),
        (
            "deals",
            "value",
            ["No date yet", "Fleet tracking", "Brand refresh", "Consulting retainer", "Warehouse scanners"],
        ),
        ("deals", "probability", None),
        ("deals", "close_date", None),
    ],
)
def test_sort_by_each_column_both_ways(data, table, column, asc):
    up = names(data.get(f"/api/{table}?sort={column}&order=asc&today={TODAY}"))
    down = names(data.get(f"/api/{table}?sort={column}&order=desc&today={TODAY}"))
    if asc is not None:
        assert up == asc
    assert sorted(up) == sorted(down)
    assert len(up) > 1


def test_counts_and_totals_in_the_organizations_table(data):
    rows = {r["name"]: r for r in data.get("/api/organizations").json()["items"]}
    assert rows["Kestrel Logistics"]["contacts"] == 1
    assert rows["Kestrel Logistics"]["open_deals"] == 2
    assert rows["Kestrel Logistics"]["open_value"] == 48200
    assert rows["marlow Studio"]["open_deals"] == 1  # the won deal isn't open
    assert rows["Orla Schools Trust"]["open_value"] == 0
    assert names(data.get("/api/organizations?sort=open_value&order=desc"))[0] == "Kestrel Logistics"


def test_late_flag_in_the_deals_table(data):
    rows = {r["name"]: r for r in data.get(f"/api/deals?today={TODAY}").json()["items"]}
    assert rows["Brand refresh"]["late"] is True
    assert rows["Warehouse scanners"]["late"] is False


def test_paging_with_totals(client):
    for i in range(30):
        client.post("/api/organizations", json={"name": f"Org {i:02d}"})
    first = client.get("/api/organizations").json()
    assert first["total"] == 30 and len(first["items"]) == 25 and first["page"] == 1
    second = client.get("/api/organizations?page=2").json()
    assert [r["name"] for r in second["items"]] == [f"Org {i}" for i in range(25, 30)]
    small = client.get("/api/organizations?page=3&page_size=10&q=org 2").json()
    assert small["total"] == 10 and small["items"] == []


def test_contact_status_filter(data):
    assert names(data.get("/api/contacts?status=lead")) == ["ana Ruiz", "Owen Price"]
    assert names(data.get("/api/contacts?status=qualified")) == ["Tom Becker"]
    assert names(data.get("/api/contacts?status=customer")) == ["Dana Okafor"]
    assert data.get("/api/contacts?status=customer").json()["total"] == 1
    assert data.get("/api/contacts?status=boss").status_code == 422


def test_unknown_sort_column_is_refused(data):
    response = data.get("/api/organizations?sort=notes")
    assert response.status_code == 422
    assert "sort" in response.json()["fields"]
    assert data.get(f"/api/deals?sort=name;drop&today={TODAY}").status_code == 422
    assert data.get(f"/api/deals?order=sideways&today={TODAY}").status_code == 422
    assert data.get(f"/api/deals?page=0&today={TODAY}").status_code == 422
    assert data.get(f"/api/deals?page_size=500&today={TODAY}").status_code == 422


@pytest.mark.parametrize("q", ["émile", "ÉMILE", "Émi", "acme", "ACME", "Acm"])
def test_search_ignores_case_for_accented_letters_too(client, q):
    client.post("/api/organizations", json={"name": "Émile Ateliers"})
    client.post("/api/organizations", json={"name": "Acme Ltd"})
    contact = client.post("/api/contacts", json={"name": "Émile Durand"}).json()
    client.post(
        f"/api/deals?today={TODAY}",
        json={"name": "Émile refit", "stage": "new", "value": 100, "contact_id": contact["id"]},
    )

    names = [o["name"] for o in client.get("/api/organizations", params={"q": q}).json()["items"]]
    expected = "Acme Ltd" if q.lower().startswith("ac") else "Émile Ateliers"
    assert names == [expected]
    if expected.startswith("Émile"):
        assert client.get("/api/contacts", params={"q": q}).json()["total"] == 1
        assert client.get("/api/deals", params={"q": q, "today": TODAY}).json()["total"] == 1


@pytest.mark.parametrize("q", ["ΟΣ", "ος", "οσκ", "ΟΣΚΑΡ"])
def test_search_treats_greek_final_sigma_as_sigma(client, q):
    client.post("/api/organizations", json={"name": "ΟΣΚΑΡ Logistics"})
    assert [o["name"] for o in client.get("/api/organizations", params={"q": q}).json()["items"]] == ["ΟΣΚΑΡ Logistics"]


def test_search_updates_linked_names_and_clears_an_optional_field(client):
    org = client.post("/api/organizations", json={"name": "Straße", "industry": "Logistics"}).json()
    contact = client.post("/api/contacts", json={"name": "Óscar", "organization_id": org["id"]}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}", json={"name": "Refit", "value": 500, "stage": "new", "contact_id": contact["id"]}
    ).json()
    assert names(client.get("/api/contacts", params={"q": "STRASSE"})) == ["Óscar"]
    assert client.patch(f"/api/contacts/{contact['id']}", json={"name": "ΟΣΚΑΡ"}).is_success
    assert client.patch(f"/api/organizations/{org['id']}", json={"industry": None}).is_success
    assert names(client.get("/api/organizations", params={"q": "LOGISTICS"})) == []
    assert names(client.get("/api/deals", params={"q": "ος", "today": TODAY})) == [deal["name"]]
