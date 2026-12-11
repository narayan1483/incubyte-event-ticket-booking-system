import sqlite3
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field, StrictInt
from .security import admin_user, current_user, get_db

router = APIRouter(prefix="/api/events", dependencies=[Depends(current_user)])
admin_only = [Depends(admin_user)]

class EventIn(BaseModel):
    code: str = Field(min_length=1)
    name: str = Field(min_length=1)
    venue: str = Field(min_length=1)
    category: str = Field(min_length=1)
    starts_at: AwareDatetime
    ticket_price: StrictInt = Field(ge=0)
    seats: StrictInt = Field(ge=0)

    def row(self):
        data = self.model_dump()
        data["starts_at"] = utc(self.starts_at)
        return data

class SeatsIn(BaseModel):
    seats: StrictInt = Field(ge=1)

def utc(moment):
    """One fixed UTC format, so that text comparison matches time order."""
    return moment.astimezone(timezone.utc).isoformat(timespec="microseconds")

def find_event(db, event_id):
    row = db.execute("SELECT * FROM events WHERE id=?", (event_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Event not found")
    return dict(row)

def write(db, sql, values):
    try:
        with db:
            return db.execute(sql, values)
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Event code already exists")

@router.post("", status_code=201, dependencies=admin_only)
def add(body: EventIn, db=Depends(get_db)):
    cur = write(db, "INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats)"
                " VALUES(:code,:name,:venue,:category,:starts_at,:ticket_price,:seats)", body.row())
    return find_event(db, cur.lastrowid)

@router.get("")
@router.get("/search")
def search(name: str = None, venue: str = None, category: str = None,
           date_from: AwareDatetime = None, date_to: AwareDatetime = None,
           min_price: int = None, max_price: int = None, db=Depends(get_db)):
    filters = [
        ("starts_at > ?", utc(datetime.now(timezone.utc))),
        ("instr(lower(name), lower(?)) > 0", name),
        ("instr(lower(venue), lower(?)) > 0", venue),
        ("lower(category) = lower(?)", category),
        ("starts_at >= ?", date_from and utc(date_from)),
        ("starts_at <= ?", date_to and utc(date_to)),
        ("ticket_price >= ?", min_price),
        ("ticket_price <= ?", max_price),
    ]
    active = [(clause, value) for clause, value in filters if value is not None]
    where = " AND ".join(clause for clause, _ in active)
    rows = db.execute(f"SELECT * FROM events WHERE {where} ORDER BY starts_at",
                      [value for _, value in active])
    return [dict(row) for row in rows]

@router.put("/{event_id}", dependencies=admin_only)
def update(event_id: int, body: EventIn, db=Depends(get_db)):
    find_event(db, event_id)
    write(db, "UPDATE events SET code=:code,name=:name,venue=:venue,category=:category,"
          "starts_at=:starts_at,ticket_price=:ticket_price,seats=:seats WHERE id=:id",
          {**body.row(), "id": event_id})
    return find_event(db, event_id)

@router.delete("/{event_id}", status_code=204, dependencies=admin_only)
def delete(event_id: int, db=Depends(get_db)):
    find_event(db, event_id)
    try:
        with db:
            db.execute("DELETE FROM events WHERE id=?", (event_id,))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Event has bookings and cannot be deleted")

@router.post("/{event_id}/add-seats", dependencies=admin_only)
def add_seats(event_id: int, body: SeatsIn, db=Depends(get_db)):
    find_event(db, event_id)
    with db:
        db.execute("UPDATE events SET seats = seats + ? WHERE id=?", (body.seats, event_id))
    return find_event(db, event_id)
