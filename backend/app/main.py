import os
from fastapi import FastAPI
from . import auth, bookings, events
from .db import init

def create_app(db_path=None, secret=None):
    app = FastAPI(title="Event Ticket Booking")
    app.state.db_path = db_path or os.getenv("DB_PATH", "tickets.db")
    app.state.secret = secret or os.environ["JWT_SECRET"]
    init(app.state.db_path)
    app.include_router(auth.router)
    app.include_router(events.router)
    app.include_router(bookings.router)
    return app
