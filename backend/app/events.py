import sqlite3
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime, BaseModel, Field, StrictInt, field_validator
from .db import tx
from .security import admin_user, current_user, get_db

router = APIRouter(prefix="/api/events", dependencies=[Depends(current_user)])
admin_only = [Depends(admin_user)]

class EventBase(BaseModel):
    code: str = Field(min_length=1)
    name: str = Field(min_length=1)
    venue: str = Field(min_length=1)
    category: str = Field(min_length=1)
    starts_at: AwareDatetime
    ticket_price: StrictInt = Field(ge=0)

    @field_validator("code", "name", "venue", "category")
    @classmethod
    def strip_required_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("code")
    @classmethod
    def uppercase_code(cls, v: str) -> str:
        return v.upper()

    def row(self):
        data = self.model_dump()
        data["starts_at"] = utc(self.starts_at)
        return data

class EventIn(EventBase):
    seats: StrictInt = Field(ge=0)

class EventUpdate(EventBase):
    seats: Optional[StrictInt] = Field(default=None, ge=0)

class SeatsIn(BaseModel):
    seats: StrictInt = Field(ge=1)

def utc(moment):
    """One fixed UTC format, so that text comparison matches time order."""
    return moment.astimezone(timezone.utc).isoformat(timespec="microseconds")

def find_event(db, event_id):
    row = db.execute(
        "SELECT e.*, COUNT(b.id) AS booking_count"
        " FROM events e LEFT JOIN bookings b ON b.event_id = e.id"
        " WHERE e.id = ? GROUP BY e.id",
        (event_id,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Event not found")
    return dict(row)

def write(db, sql, values):
    try:
        with tx(db):
            return db.execute(sql, values)
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Event code already exists")

def _non_empty(val: Optional[str]) -> Optional[str]:
    if val is None:
        return None
    cleaned = val.strip()
    return cleaned or None

@router.post("", status_code=201, dependencies=admin_only)
def add(body: EventIn, db=Depends(get_db)):
    cur = write(db, "INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats)"
                " VALUES(:code,:name,:venue,:category,:starts_at,:ticket_price,:seats)", body.row())
    return find_event(db, cur.lastrowid)

@router.get("")
@router.get("/search")
def search(name: Optional[str] = None, venue: Optional[str] = None, category: Optional[str] = None,
           date_from: Optional[AwareDatetime] = None, date_to: Optional[AwareDatetime] = None,
           min_price: Optional[int] = Query(default=None, ge=0),
           max_price: Optional[int] = Query(default=None, ge=0),
           include_past: bool = False,
           user=Depends(current_user), db=Depends(get_db)):
    if include_past and not user["is_admin"]:
        raise HTTPException(403, "Admin only")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "min_price cannot exceed max_price")
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(422, "date_from cannot be after date_to")
    filters = [
        None if include_past else ("e.starts_at > ?", utc(datetime.now(timezone.utc))),
        ("instr(lower(e.name), lower(?)) > 0", _non_empty(name)),
        ("instr(lower(e.venue), lower(?)) > 0", _non_empty(venue)),
        ("lower(e.category) = lower(?)", _non_empty(category)),
        ("e.starts_at >= ?", date_from and utc(date_from)),
        ("e.starts_at <= ?", date_to and utc(date_to)),
        ("e.ticket_price >= ?", min_price),
        ("e.ticket_price <= ?", max_price),
    ]
    active = [pair for pair in filters if pair is not None and pair[1] is not None]
    where = f"WHERE {' AND '.join(clause for clause, _ in active)}" if active else ""
    rows = db.execute(
        f"SELECT e.*, COUNT(b.id) AS booking_count"
        f" FROM events e LEFT JOIN bookings b ON b.event_id = e.id"
        f" {where} GROUP BY e.id ORDER BY e.starts_at",
        [value for _, value in active],
    )
    return [dict(row) for row in rows]

@router.put("/{event_id}", dependencies=admin_only)
def update(event_id: int, body: EventUpdate, db=Depends(get_db)):
    data = body.row()
    try:
        with tx(db):
            find_event(db, event_id)
            if data["seats"] is None:
                db.execute(
                    "UPDATE events SET code=:code,name=:name,venue=:venue,category=:category,"
                    "starts_at=:starts_at,ticket_price=:ticket_price WHERE id=:id",
                    {k: v for k, v in data.items() if k != "seats"} | {"id": event_id},
                )
            else:
                db.execute(
                    "UPDATE events SET code=:code,name=:name,venue=:venue,category=:category,"
                    "starts_at=:starts_at,ticket_price=:ticket_price,seats=:seats WHERE id=:id",
                    {**data, "id": event_id},
                )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Event code already exists")
    return find_event(db, event_id)

@router.delete("/{event_id}", status_code=204, dependencies=admin_only)
def delete(event_id: int, db=Depends(get_db)):
    try:
        with tx(db):
            find_event(db, event_id)
            db.execute("DELETE FROM events WHERE id=?", (event_id,))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Event has bookings and cannot be deleted")

@router.post("/{event_id}/add-seats", dependencies=admin_only)
def add_seats(event_id: int, body: SeatsIn, db=Depends(get_db)):
    with tx(db):
        find_event(db, event_id)
        db.execute("UPDATE events SET seats = seats + ? WHERE id=?", (body.seats, event_id))
    return find_event(db, event_id)
