import pytest
from conftest import event, when

def create(client, admin, **changes):
    return client.post("/api/events", json=event(**changes), headers=admin).json()["id"]

def seats(client, headers):
    return client.get("/api/events", headers=headers).json()[0]["seats"]

def book(client, headers, event_id, tickets=2):
    return client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)

@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", 11])
def test_invalid_ticket_count_keeps_seats(client, admin, tickets):
    i = create(client, admin)
    assert book(client, admin, i, tickets).status_code in (409, 422)
    assert seats(client, admin) == 10

def test_past_event_cannot_be_booked(client, admin):
    i = create(client, admin, starts_at=when(-1))
    assert book(client, admin, i).status_code == 409

def test_booking_stores_price_at_booking_time(client, admin, login):
    i, user = create(client, admin), login()
    assert book(client, user, i).status_code == 201
    client.put(f"/api/events/{i}", json=event(ticket_price=900, seats=8), headers=admin)
    mine = client.get("/api/bookings/me", headers=user).json()
    assert (mine[0]["total_price"], mine[0]["status"]) == (1000, "confirmed")

def test_cancel_by_owner_only_and_only_once(client, admin, login):
    i, user = create(client, admin), login()
    url = f"/api/bookings/{book(client, user, i).json()['id']}/cancel"
    assert client.post(url, headers=admin).status_code == 403
    assert client.post(url, headers=user).json()["status"] == "cancelled"
    assert client.post(url, headers=user).status_code == 409
    assert seats(client, user) == 10

def test_cannot_cancel_after_event_starts(client, admin):
    i = create(client, admin)
    booking = book(client, admin, i).json()["id"]
    client.put(f"/api/events/{i}", json=event(starts_at=when(-1)), headers=admin)
    assert client.post(f"/api/bookings/{booking}/cancel", headers=admin).status_code == 409
