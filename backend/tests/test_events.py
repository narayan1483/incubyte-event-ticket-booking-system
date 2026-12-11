from conftest import event, when

def test_only_admin_can_add(client, login):
    assert client.post("/api/events", json=event(), headers=login()).status_code == 403

def test_duplicate_code_rejected_on_add_and_update(client, admin):
    client.post("/api/events", json=event(), headers=admin)
    assert client.post("/api/events", json=event(), headers=admin).status_code == 409
    other = client.post("/api/events", json=event(code="EV2"), headers=admin).json()
    r = client.put(f"/api/events/{other['id']}", json=event(), headers=admin)
    assert r.status_code == 409

def test_duplicate_code_rejected_case_insensitively_and_self_update_allowed(client, admin):
    first = client.post("/api/events", json=event(code="EV1"), headers=admin)
    assert first.status_code == 201
    assert client.post("/api/events", json=event(code=" ev1 "), headers=admin).status_code == 409
    assert client.post("/api/events", json=event(code="Ev1"), headers=admin).status_code == 409

    other = client.post("/api/events", json=event(code="EV2"), headers=admin).json()
    assert client.put(f"/api/events/{other['id']}", json=event(code=" ev1 "), headers=admin).status_code == 409

    same = client.put(f"/api/events/{first.json()['id']}", json=event(code=" ev1 ", name="Updated Name"), headers=admin)
    assert same.status_code == 200
    assert same.json()["code"] == "EV1"
    assert same.json()["name"] == "Updated Name"

def test_list_shows_only_upcoming_and_search_filters(client, admin):
    client.post("/api/events", json=event(), headers=admin)
    client.post("/api/events", json=event(code="EV2", name="Jazz Gala", venue="Mumbai Arena",
                                        category="music", starts_at=when(10), ticket_price=1200), headers=admin)
    client.post("/api/events", json=event(code="OLD", starts_at=when(-1)), headers=admin)
    assert [e["code"] for e in client.get("/api/events", headers=admin).json()] == ["EV1", "EV2"]
    find = lambda **params: client.get("/api/events/search", params=params, headers=admin).json()
    assert len(find(name="rock", category="concert", max_price=500)) == 1
    assert [e["code"] for e in find(venue="mumbai")] == ["EV2"]
    assert [e["code"] for e in find(date_from=when(7), date_to=when(12))] == ["EV2"]
    assert [e["code"] for e in find(min_price=1000, max_price=1500)] == ["EV2"]
    assert len(find(name="", category="")) == 2
    assert find(min_price=1501) == []

def test_admin_can_include_past_events_but_customer_cannot(client, admin, login):
    client.post("/api/events", json=event(), headers=admin)
    client.post("/api/events", json=event(code="OLD", starts_at=when(-1)), headers=admin)
    assert client.get("/api/events?include_past=true", headers=login()).status_code == 403
    codes = [e["code"] for e in client.get("/api/events?include_past=true", headers=admin).json()]
    assert set(codes) == {"EV1", "OLD"}

def test_update_preserves_seats_when_omitted_and_rejects_blank_fields(client, admin, login):
    created = client.post("/api/events", json=event(seats=10), headers=admin).json()
    customer = login()
    client.post(f"/api/events/{created['id']}/book", json={"tickets": 3}, headers=customer)

    payload = event(name="  Rock Night Live  ", ticket_price=750)
    payload.pop("seats")
    updated = client.put(f"/api/events/{created['id']}", json=payload, headers=admin)
    assert updated.status_code == 200
    assert updated.json()["name"] == "Rock Night Live"
    assert updated.json()["seats"] == 7
    assert updated.json()["booking_count"] == 1

    assert client.post("/api/events", json=event(code="   "), headers=admin).status_code == 422
    assert client.put("/api/events/9999", json=event(), headers=admin).status_code == 404

def test_add_seats_and_delete(client, admin):
    i = client.post("/api/events", json=event(), headers=admin).json()["id"]
    r = client.post(f"/api/events/{i}/add-seats", json={"seats": 50}, headers=admin)
    assert r.json()["seats"] == 60
    assert client.post("/api/events/9999/add-seats", json={"seats": 5}, headers=admin).status_code == 404
    assert client.delete(f"/api/events/{i}", headers=admin).status_code == 204
    assert client.delete(f"/api/events/{i}", headers=admin).status_code == 404

def test_cannot_delete_event_with_bookings_preserving_history(client, admin, login):
    i = client.post("/api/events", json=event(), headers=admin).json()["id"]
    user = login()
    client.post(f"/api/events/{i}/book", json={"tickets": 2}, headers=user)
    res = client.delete(f"/api/events/{i}", headers=admin)
    assert res.status_code == 409
    assert len(client.get("/api/bookings/me", headers=user).json()) == 1

def test_search_rejects_inverted_price_and_date_ranges_and_allows_equal_bounds(client, admin):
    exact_time = when(5)
    client.post("/api/events", json=event(code="EV1", starts_at=exact_time, ticket_price=500), headers=admin)

    bad_price = client.get("/api/events/search", params={"min_price": 600, "max_price": 400}, headers=admin)
    assert bad_price.status_code == 422
    assert "min_price" in bad_price.json()["detail"].lower()

    bad_dates = client.get("/api/events/search", params={"date_from": when(10), "date_to": when(5)}, headers=admin)
    assert bad_dates.status_code == 422
    assert "date_from" in bad_dates.json()["detail"].lower()

    eq_price = client.get("/api/events/search", params={"min_price": 500, "max_price": 500}, headers=admin)
    assert eq_price.status_code == 200
    assert [e["code"] for e in eq_price.json()] == ["EV1"]

    eq_date = client.get("/api/events/search", params={"date_from": exact_time, "date_to": exact_time}, headers=admin)
    assert eq_date.status_code == 200
    assert [e["code"] for e in eq_date.json()] == ["EV1"]
