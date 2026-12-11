# Interview Preparation Guide — EventSphere

This guide summarizes how **EventSphere** works end to end so you can explain every design choice clearly during technical and software craftsmanship interviews.

---

## 1. Complete Project Explanation (30-Second Pitch)

EventSphere is a full-stack event discovery and ticket booking system built with **FastAPI**, **SQLite**, and **React + Tailwind CSS**. Customers register, log in, search upcoming events with multi-criteria filters, preview ticket totals, confirm bookings safely under concurrent load, and cancel eligible bookings before an event starts. Administrators manage events and seat inventory through a role-protected Admin Dashboard.

---

## 2. Backend Architecture & Important Source Files

The backend lives in `backend/app/` and follows a clean modular layout:

- **`backend/app/main.py` (`create_app`)**: Application factory that accepts `db_path` and `secret` (or reads environment variables), initializes the SQLite schema, and mounts the `auth`, `events`, and `bookings` routers. Using a factory makes isolated per-test databases easy in Pytest.
- **`backend/app/db.py` (`SCHEMA`, `connect`, `tx`, `init`, `make_admin`)**:
  - Creates three tables (`users`, `events`, `bookings`) plus a case-insensitive unique index `idx_events_code_nocase` on `events(code COLLATE NOCASE)`.
  - Enables `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, and `PRAGMA journal_mode = WAL`.
  - Provides `tx(conn)` which runs `BEGIN IMMEDIATE` and commits or rolls back deterministically.
- **`backend/app/security.py` (`hash_password`, `verify_password`, `create_token`, `current_user`, `admin_user`)**:
  - Salted `scrypt` password hashing (`os.urandom(16)`, `n=2^14, r=8, p=1`) and constant-time verification via `hmac.compare_digest`.
  - `HS256` JWT signing and decoding with `require=["sub", "exp"]`, followed by a live SQLite lookup to verify the user exists and read `is_admin`.
- **`backend/app/auth.py`**: `POST /api/auth/register` (normalizes email lowercase, rejects duplicates `409`, rejects blank/short passwords `422`) and `POST /api/auth/login` (returns `{ token, is_admin, email }`).
- **`backend/app/events.py`**: Admin CRUD (`POST`, `PUT`, `DELETE`, `POST /add-seats`), public-to-authenticated event listing (`GET /api/events`), multi-filter search (`GET /api/events/search`), inverted range validation (`422`), uppercase event code normalization, `booking_count` aggregation, and safe `EventUpdate` (preserves `seats` if omitted).
- **`backend/app/bookings.py`**: `POST /api/events/{id}/book`, `GET /api/bookings/me` (with optional `status=confirmed|cancelled`), and `POST /api/bookings/{id}/cancel`.
- **`backend/dev.py` & `backend/make_admin.py`**: Local Uvicorn runner (reads `backend/.env` if present) and CLI script to promote a registered user to admin.

---

## 3. Frontend Architecture & Important Source Files

The frontend lives in `frontend/src/` and talks to FastAPI through Vite's `/api` proxy:

- **`api.js`**: Central `fetch` wrapper attaching `Authorization: Bearer <token>`, clearing invalid sessions on `401`, and converting FastAPI error payloads into readable messages.
- **`rules.js`**: Pure domain functions (`canBook`, `canCancel`, `formatPrice`, `computeTotalPrice`, `isValidBookingQty`, `getSeatStatus`, `formatDateTime`, `summarizeEvents`). Keeping rules pure lets Vitest unit-test them without DOM overhead.
- **`App.jsx`**: Root shell managing `sessionStorage` auth state, role-aware navigation (`Events`, `My Bookings`, and `Admin Dashboard` for admins), and global notifications.
- **`Auth.jsx`**: Sign-in / registration tabs, email/password validation, password confirmation on sign-up, password show/hide toggle, and duplicate-submit protection.
- **`Events.jsx`**: Customer dashboard with 7 search/filter fields, inverted range validation, event cards, live booking price preview, and confirmation modal before booking.
- **`Bookings.jsx`**: Customer reservation list showing stored purchase-time `total_price`, `All / Confirmed / Cancelled` filter pills backed by `GET /api/bookings/me?status=...`, and confirmation-guarded cancellation.
- **`AdminDashboard.jsx` & `EventForm.jsx`**: Real-data summary cards, `All / Upcoming / Past` event filters, create/edit forms (omitting `seats` on edit), inline `+ Seats` top-up, and booking-history-protected `Delete` buttons.
- **`ConfirmModal.jsx` & `FilterPills.jsx`**: Reusable accessible UI components (`role="dialog"`, `role="group"`, `aria-pressed`).

---

## 4. Database Design

- **`users`**: `id` (PK), `email` (UNIQUE), `password` (`salt:digest`), `is_admin` (`0` or `1`).
- **`events`**: `id` (PK), `code` (UNIQUE + `idx_events_code_nocase`), `name`, `venue`, `category`, `starts_at` (UTC ISO-8601), `ticket_price` (whole INR rupees), `seats` (`CHECK(seats >= 0)`).
- **`bookings`**: `id` (PK), `user_id` (FK → `users.id`), `event_id` (FK → `events.id`), `tickets`, `total_price` (purchase-time snapshot), `booked_at`, `status` (`confirmed` | `cancelled`).

Because `bookings.event_id` is a foreign key without `ON DELETE CASCADE`, SQLite blocks deleting any event that has bookings (`409 Conflict`), preserving financial/booking history.

---

## 5. JWT Authentication & Authorization Flow

1. User submits email + password to `/api/auth/login`.
2. Backend hashes/compares password and signs a JWT with `sub = str(user_id)` and `exp = now + 8 hours`.
3. React stores the token in `sessionStorage` and sends `Authorization: Bearer <token>` on every API call.
4. Backend `current_user()` verifies signature, `sub`, and `exp`, then fetches the user from SQLite (so deleted users or revoked privileges take effect immediately).
5. Admin routes depend on `admin_user()`, which checks `user["is_admin"]` and returns `403 Forbidden` for customers.

---

## 6. Booking, Cancellation & Concurrency Handling

- **Why `BEGIN IMMEDIATE` matters**: In Python's `sqlite3`, a normal `SELECT` does not acquire a write lock. If `book()` checked `starts_at > now()` before acquiring a write lock, an admin could move `starts_at` to the past right before `UPDATE events`. Using `with tx(db):` runs `BEGIN IMMEDIATE`, acquiring SQLite's write lock *before* reading `starts_at`, `ticket_price`, or `seats`.
- **Preventing double booking**: Inside `tx(db)`, `book()` executes `UPDATE events SET seats = seats - ? WHERE id=? AND seats >= ?`. If two requests race for the last 2 seats, SQLite serializes them; the first updates 1 row (`rowcount == 1`), and the second updates 0 rows (`rowcount == 0` → `409 Conflict`).
- **Preventing double seat restoration on cancellation**: Inside `tx(db)`, `cancel()` verifies ownership (`403`) and `starts_at > now()` (`409`), then runs `UPDATE bookings SET status='cancelled' WHERE id=? AND status='confirmed'`. Only the first request sees `rowcount == 1` and increments `events.seats`; concurrent duplicate cancel requests see `rowcount == 0` and return `409`.

---

## 7. TDD Workflow & SOLID Principles Applied

Every feature and fix followed **Red → Green → Refactor**:
- Write failing test(s) first and observe the actual failure (`test: ...` commit).
- Implement the minimum clean code to pass (`feat: ...` / `fix: ...` commit).
- Refactor shared logic (such as extracting `getSeatStatus` into `rules.js` and `FilterPills.jsx` across `Bookings.jsx` and `AdminDashboard.jsx`) and re-run all suites.

**SOLID in practice**:
- **Single Responsibility**: Routers, security (`security.py`), persistence (`db.py`), pure UI rules (`rules.js`), and shared dialogs (`ConfirmModal.jsx`) each have one clear job.
- **Open/Closed**: Search clauses in `events.py` are composed declaratively from a filter list; `ConfirmModal.jsx` and `FilterPills.jsx` accept props instead of duplicating UI.
- **Dependency Inversion**: Route handlers depend on FastAPI `Depends(get_db)`, `Depends(current_user)`, and `Depends(admin_user)`, making test injection effortless.

---

## 8. The Five Improvements Explained

1. **Case-Insensitive Unique Event Codes**: Added `idx_events_code_nocase` (`COLLATE NOCASE`) in `db.py` and `.upper()` normalization in `EventBase` (`events.py`), preventing `"EV1"` and `"ev1"` duplicates while allowing an event to retain its own code on `PUT`.
2. **Search Range Validation**: Added explicit `422` checks in `events.py` (`min_price > max_price`, `date_from > date_to`) while keeping equal bounds (`min == max`) valid, plus matching client-side validation in `Events.jsx`.
3. **Frontend Business Logic (`rules.js`)**: Extracted `getSeatStatus(event)` so `SeatBadge` in `Events.jsx` has zero duplicated logic, hardened `formatPrice` against negative values (`"Invalid price"`), and hardened `computeTotalPrice` / `isValidBookingQty` against negative prices and zero-seat events.
4. **Booking Status Filters**: Added `Optional[Literal["confirmed", "cancelled"]]` filtering on `GET /api/bookings/me` (returning `422` for unsupported values while preserving user isolation) and `All / Confirmed / Cancelled` filter pills in `Bookings.jsx`.
5. **Admin Dashboard Filters**: Added `All / Upcoming / Past` filter pills in `AdminDashboard.jsx` while keeping the 4 top summary cards anchored to all events.

---

## 9. Common Technical & Craftsmanship Interview Questions

1. **Why store `total_price` in `bookings` instead of computing it from `events.ticket_price`?**
   So historical receipts never change if an admin updates an event's ticket price later.
2. **Why use whole-rupee `StrictInt` for prices instead of floats?**
   Floating-point math (`0.1 + 0.2`) introduces rounding errors. Integer INR rupees keep arithmetic exact; if fractional currency or taxes are added later, integer paise or `Decimal` should be used.
3. **Why does `PUT /api/events/:id` make `seats` optional?**
   If an admin edits an event title or price while customers are booking tickets, resending a stale `seats` value would overwrite live bookings. Leaving `seats` optional preserves concurrent deductions; capacity top-ups go through `POST /api/events/:id/add-seats`.
4. **Why block deleting an event that has bookings?**
   To preserve foreign-key integrity and user booking history (`409 Conflict`). In a larger product, soft-archiving (`is_archived`) would hide it from public listings without losing history.
5. **How did you test concurrency if SQLite is a single file?**
   Using `ThreadPoolExecutor` + `threading.Barrier(2)` in `backend/tests/test_integrity.py` so multiple threads hit `book`, `cancel`, `POST /events`, and `PUT /events` simultaneously against a real temp SQLite file.
6. **How did you use AI responsibly?**
   Claude generated the initial starter; ChatGPT added JWT/concurrency regression tests and CI; Gemini (Antigravity) hardened SQLite transactions, upgraded the frontend to EventSphere, implemented the 5 TDD improvements, and ran browser E2E checks. Every AI session is disclosed in `README.md`, `prompts/`, and Git `Co-authored-by` trailers—and I personally reviewed, tested, and traced every flow in the live app.
