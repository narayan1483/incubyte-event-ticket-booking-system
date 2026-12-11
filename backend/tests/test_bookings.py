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

def test_booking_and_cancelling_missing_records_return_404(client, login):
    user = login()
    assert book(client, user, 9999).status_code == 404
    assert client.post("/api/bookings/9999/cancel", headers=user).status_code == 404

def test_free_event_booking_and_user_isolation(client, admin, login):
    i = create(client, admin, code="FREE1", ticket_price=0, seats=5)
    alice = login("alice@x.com")
    bob = login("bob@x.com")
    res = book(client, alice, i, tickets=3)
    assert res.status_code == 201
    assert res.json()["total_price"] == 0

    alice_bookings = client.get("/api/bookings/me", headers=alice).json()
    bob_bookings = client.get("/api/bookings/me", headers=bob).json()
    assert len(alice_bookings) == 1
    assert alice_bookings[0]["event_code"] == "FREE1"
    assert alice_bookings[0]["event_venue"] == "Raipur"
    assert bob_bookings == []

def test_my_bookings_supports_status_filter_and_rejects_invalid_status(client, admin, login):
    event_id = create(client, admin, seats=10)
    alice = login("alice2@x.com")
    bob = login("bob2@x.com")

    confirmed_id = book(client, alice, event_id, tickets=1).json()["id"]
    cancelled_id = book(client, alice, event_id, tickets=2).json()["id"]
    book(client, bob, event_id, tickets=1)
    client.post(f"/api/bookings/{cancelled_id}/cancel", headers=alice)

    confirmed = client.get("/api/bookings/me", params={"status": "confirmed"}, headers=alice)
    assert confirmed.status_code == 200
    assert [b["id"] for b in confirmed.json()] == [confirmed_id]

    cancelled = client.get("/api/bookings/me", params={"status": "cancelled"}, headers=alice)
    assert cancelled.status_code == 200
    assert [b["id"] for b in cancelled.json()] == [cancelled_id]

    invalid = client.get("/api/bookings/me", params={"status": "pending"}, headers=alice)
    assert invalid.status_code == 422
