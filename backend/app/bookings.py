from datetime import datetime, timezone
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StrictInt
from .db import tx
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
    with tx(db):
        event = find_event(db, event_id)
        moment = now()
        if event["starts_at"] <= moment:
            raise HTTPException(409, "Event has already started")
        # Check and decrement atomically inside the write transaction.
        taken = db.execute("UPDATE events SET seats = seats - ? WHERE id=? AND seats >= ?",
                           (body.tickets, event_id, body.tickets))
        if not taken.rowcount:
            raise HTTPException(409, "Not enough seats available")
        cur = db.execute(
            "INSERT INTO bookings(user_id,event_id,tickets,total_price,booked_at,status)"
            " VALUES(?,?,?,?,?,'confirmed')",
            (user["id"], event_id, body.tickets, event["ticket_price"] * body.tickets, moment))
    return find_booking(db, cur.lastrowid)

@router.get("/bookings/me")
def my_bookings(
    status: Optional[Literal["confirmed", "cancelled"]] = None,
    user=Depends(current_user),
    db=Depends(get_db),
):
    clauses = ["b.user_id=?"]
    params = [user["id"]]
    if status is not None:
        clauses.append("b.status=?")
        params.append(status)
    rows = db.execute(
        f"SELECT b.*, e.name AS event_name, e.code AS event_code,"
        f" e.venue AS event_venue, e.category AS event_category, e.starts_at"
        f" FROM bookings b JOIN events e ON e.id = b.event_id"
        f" WHERE {' AND '.join(clauses)} ORDER BY b.id DESC",
        params,
    )
    return [dict(row) for row in rows]

@router.post("/bookings/{booking_id}/cancel")
def cancel(booking_id: int, user=Depends(current_user), db=Depends(get_db)):
    with tx(db):
        booking = find_booking(db, booking_id)
        if booking["user_id"] != user["id"]:
            raise HTTPException(403, "You can cancel only your own booking")
        if find_event(db, booking["event_id"])["starts_at"] <= now():
            raise HTTPException(409, "Event has already started")
        changed = db.execute("UPDATE bookings SET status='cancelled'"
                             " WHERE id=? AND status='confirmed'", (booking_id,))
        if not changed.rowcount:
            raise HTTPException(409, "Booking is already cancelled")
        db.execute("UPDATE events SET seats = seats + ? WHERE id=?",
                   (booking["tickets"], booking["event_id"]))
    return find_booking(db, booking_id)
