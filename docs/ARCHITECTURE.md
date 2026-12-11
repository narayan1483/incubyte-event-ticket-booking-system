# Architecture & Transaction Flows

This document supplements [README.md](../README.md) with sequence diagrams illustrating how EventSphere enforces authorization and prevents race conditions.

## 1. JWT Authentication & Role Authorization

```mermaid
sequenceDiagram
    actor User
    participant UI as React Frontend
    participant API as FastAPI Route
    participant Sec as security.py
    participant DB as SQLite (users)

    User->>UI: Submit email & password
    UI->>API: POST /api/auth/login
    API->>DB: SELECT * FROM users WHERE lower(email)=?
    DB-->>API: User row (scrypt hash, is_admin)
    API->>Sec: verify_password(password, stored)
    Sec-->>API: hmac.compare_digest == True
    API->>Sec: create_token(user.id, JWT_SECRET)
    API-->>UI: { token, is_admin, email }

    User->>UI: Open Admin Dashboard / Protected Route
    UI->>API: Request with Authorization: Bearer <token>
    API->>Sec: jwt.decode(require=["sub", "exp"])
    Sec->>DB: SELECT * FROM users WHERE id=?
    DB-->>Sec: Current user record
    alt Non-admin calling admin route
        Sec-->>UI: 403 Forbidden ("Admin only")
    else Valid role
        API-->>UI: 200 OK / 201 Created
    end
```

## 2. Atomic Booking & Cancellation (`BEGIN IMMEDIATE`)

All mutating operations in [`backend/app/bookings.py`](../backend/app/bookings.py) and [`backend/app/events.py`](../backend/app/events.py) wrap their read-check-write steps inside `with tx(db):` (`BEGIN IMMEDIATE`), acquiring SQLite's write lock before reading `starts_at`, `ticket_price`, or `seats`.

```mermaid
sequenceDiagram
    actor C1 as Customer 1
    actor C2 as Customer 2
    participant API as bookings.py
    participant DB as SQLite (tickets.db)

    Note over DB: Event EV1 has 3 seats left, starts in future
    par Concurrent Requests
        C1->>API: POST /api/events/1/book {tickets: 2}
    and
        C2->>API: POST /api/events/1/book {tickets: 2}
    end

    API->>DB: BEGIN IMMEDIATE (C1 acquires write lock)
    Note over DB: C2 waits up to busy_timeout=5000ms
    API->>DB: SELECT event (check starts_at > now, read ticket_price)
    API->>DB: UPDATE events SET seats = seats - 2 WHERE id=1 AND seats >= 2
    DB-->>API: rowcount = 1 (seats now 1)
    API->>DB: INSERT INTO bookings (total_price = price * 2, status='confirmed')
    API->>DB: COMMIT
    API-->>C1: 201 Created

    API->>DB: BEGIN IMMEDIATE (C2 acquires write lock)
    API->>DB: SELECT event (starts_at > now)
    API->>DB: UPDATE events SET seats = seats - 2 WHERE id=1 AND seats >= 2
    DB-->>API: rowcount = 0 (only 1 seat left)
    API->>DB: ROLLBACK
    API-->>C2: 409 Conflict ("Not enough seats available")
```

## 3. Cancellation & Seat Restoration

1. `with tx(db):` acquires `BEGIN IMMEDIATE`.
2. Verifies the booking exists (`404` otherwise) and belongs to `current_user` (`403` otherwise).
3. Verifies the event has not started yet (`starts_at > now()`, `409` otherwise).
4. Atomically flips status: `UPDATE bookings SET status='cancelled' WHERE id=? AND status='confirmed'`. If `rowcount == 0`, returns `409` so duplicate/concurrent cancellations can never restore seats twice.
5. Restores `seats = seats + tickets` on `events` and commits.
