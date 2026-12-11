from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StrictInt
from .events import find_event, utc
from .security import current_user, get_db

router = APIRouter(prefix="/api")

class BookingIn(BaseModel):
    tickets: StrictInt = Field(ge=1)

def now():
    return utc(datetime.now(timezone.utc))

def find_booking(db, booking_id):
    row = db.execute("SELECT * FROM bookings WHERE id=?", (booking_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Booking not found")
    return dict(row)

@router.post("/events/{event_id}/book", status_code=201)
def book(event_id: int, body: BookingIn, user=Depends(current_user), db=Depends(get_db)):
    event = find_event(db, event_id)
    if event["starts_at"] <= now():
        raise HTTPException(409, "Event has already started")
    with db:
        # Check and decrement in one statement so concurrent requests cannot oversell.
        taken = db.execute("UPDATE events SET seats = seats - ? WHERE id=? AND seats >= ?",
                           (body.tickets, event_id, body.tickets))
        if not taken.rowcount:
            raise HTTPException(409, "Not enough seats available")
        # Price is read inside the same transaction as the seat update.
        price = find_event(db, event_id)["ticket_price"]
        cur = db.execute(
            "INSERT INTO bookings(user_id,event_id,tickets,total_price,booked_at,status)"
            " VALUES(?,?,?,?,?,'confirmed')",
            (user["id"], event_id, body.tickets, price * body.tickets, now()))
    return find_booking(db, cur.lastrowid)

@router.get("/bookings/me")
def my_bookings(user=Depends(current_user), db=Depends(get_db)):
    rows = db.execute(
        "SELECT b.*, e.name AS event_name, e.starts_at FROM bookings b"
        " JOIN events e ON e.id = b.event_id WHERE b.user_id=? ORDER BY b.id DESC", (user["id"],))
    return [dict(row) for row in rows]

@router.post("/bookings/{booking_id}/cancel")
def cancel(booking_id: int, user=Depends(current_user), db=Depends(get_db)):
    booking = find_booking(db, booking_id)
    if booking["user_id"] != user["id"]:
        raise HTTPException(403, "You can cancel only your own booking")
    if find_event(db, booking["event_id"])["starts_at"] <= now():
        raise HTTPException(409, "Event has already started")
    with db:
        changed = db.execute("UPDATE bookings SET status='cancelled'"
                             " WHERE id=? AND status='confirmed'", (booking_id,))
        if not changed.rowcount:
            raise HTTPException(409, "Booking is already cancelled")
        db.execute("UPDATE events SET seats = seats + ? WHERE id=?",
                   (booking["tickets"], booking["event_id"]))
    return find_booking(db, booking_id)
