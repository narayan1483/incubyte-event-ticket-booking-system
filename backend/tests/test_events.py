from conftest import event, when

def test_only_admin_can_add(client, login):
    assert client.post("/api/events", json=event(), headers=login()).status_code == 403

def test_duplicate_code_rejected_on_add_and_update(client, admin):
    client.post("/api/events", json=event(), headers=admin)
    assert client.post("/api/events", json=event(), headers=admin).status_code == 409
    other = client.post("/api/events", json=event(code="EV2"), headers=admin).json()
    r = client.put(f"/api/events/{other['id']}", json=event(), headers=admin)
    assert r.status_code == 409

def test_list_shows_only_upcoming_and_search_filters(client, admin):
    client.post("/api/events", json=event(), headers=admin)
    client.post("/api/events", json=event(code="OLD", starts_at=when(-1)), headers=admin)
    assert [e["code"] for e in client.get("/api/events", headers=admin).json()] == ["EV1"]
    find = lambda q: client.get(f"/api/events/search?{q}", headers=admin).json()
    assert len(find("name=rock&category=concert&max_price=500")) == 1
    assert find("min_price=501") == []

def test_add_seats_and_delete(client, admin):
    i = client.post("/api/events", json=event(), headers=admin).json()["id"]
    r = client.post(f"/api/events/{i}/add-seats", json={"seats": 50}, headers=admin)
    assert r.json()["seats"] == 60
    assert client.delete(f"/api/events/{i}", headers=admin).status_code == 204
    assert client.delete(f"/api/events/{i}", headers=admin).status_code == 404
