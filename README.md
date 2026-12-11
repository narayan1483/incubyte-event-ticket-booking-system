# EventSphere — Event Ticket Booking System

EventSphere is a full-stack event discovery and ticket booking web application built for the **Incubyte Software Craftsperson Apprenticeship** assessment.

## Problem Statement & Overview

Event organizers need a reliable way to publish upcoming events, control ticket pricing, and manage seat capacity without overselling under concurrent traffic. Customers need a clear, responsive interface to search upcoming events, preview ticket costs, confirm bookings safely, and cancel eligible reservations before an event starts.

EventSphere solves this with a FastAPI + SQLite backend enforcing atomic write transactions and strict JWT role-based access control, paired with a React + Tailwind CSS frontend.

---

## Features

### Customer Features
- **Authentication**: Account registration and sign-in with lowercase email normalization, minimum 8-character non-blank password validation, password confirmation during sign-up, and a password visibility toggle.
- **Customer Dashboard**: Personalized welcome banner, upcoming event cards showing category and event code badges, color-coded seat availability indicators, and search filters for event name, venue, category, date range, and price range.
- **Safe Ticket Booking**: Positive whole-number ticket selection, live total price preview, and an accessible confirmation dialog before submission. Sold-out and already-started events are disabled.
- **My Bookings**: Displays confirmed and cancelled reservations with purchase-time total price, booking timestamp, event venue/schedule, and confirmation-guarded cancellation for upcoming confirmed bookings.

### Admin Features
- **Protected Admin Dashboard**: Accessible only to users with `is_admin = 1` (enforced independently by backend dependencies returning `403 Forbidden`).
- **Live Operational Metrics**: Real-time summary cards for total/upcoming events, available seats, sold-out upcoming events, and total booking records.
- **Event Management**: Create events with unique event codes, edit event metadata without overwriting concurrent customer seat deductions, top up seats atomically, and delete events that have no booking records.

---

## Technology Stack

- **Backend**: Python 3.12, FastAPI, Pydantic v2 (`EmailStr`, `AwareDatetime`, `StrictInt`), SQLite (WAL mode), PyJWT (`HS256`), `hashlib.scrypt`, Uvicorn.
- **Frontend**: React 18, Vite 5, Tailwind CSS 3, HTML5, CSS3.
- **Testing**: Pytest + `pytest-cov` (backend), Vitest + jsdom + React Testing Library (frontend).
- **CI**: GitHub Actions (`.github/workflows/ci.yml`).

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser (React 18 + Tailwind CSS)"] -->|"HTTP /api/* (Vite Dev Proxy :5173)"| API["FastAPI Application (:8000)"]
    subgraph Backend["backend/app"]
        API --> Auth["auth.py\nRegister & Login"]
        API --> Events["events.py\nCRUD, Search & Add Seats"]
        API --> Bookings["bookings.py\nBook, History & Cancel"]
        Auth --> Security["security.py\nscrypt & JWT HS256"]
        Events --> Security
        Bookings --> Security
        Auth --> DB["db.py\ntx() BEGIN IMMEDIATE + WAL"]
        Events --> DB
        Bookings --> DB
    end
    DB --> SQLite[("SQLite (tickets.db)\nusers | events | bookings")]
```

For request-level booking and cancellation sequence diagrams, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Database Schema & Relationships

Defined in [`backend/app/db.py`](backend/app/db.py) with `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, and `PRAGMA journal_mode = WAL`:

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    EVENTS ||--o{ BOOKINGS : receives

    USERS {
        INTEGER id PK
        TEXT email UK "NOT NULL, stored lowercase"
        TEXT password "NOT NULL, scrypt salt:digest"
        INTEGER is_admin "NOT NULL DEFAULT 0"
    }
    EVENTS {
        INTEGER id PK
        TEXT code UK "NOT NULL"
        TEXT name
        TEXT venue
        TEXT category
        TEXT starts_at "ISO-8601 UTC"
        INTEGER ticket_price "Whole INR rupees"
        INTEGER seats "CHECK(seats >= 0)"
    }
    BOOKINGS {
        INTEGER id PK
        INTEGER user_id FK "REFERENCES users(id)"
        INTEGER event_id FK "REFERENCES events(id)"
        INTEGER tickets
        INTEGER total_price "Snapshot at booking time"
        TEXT booked_at "ISO-8601 UTC"
        TEXT status "confirmed | cancelled"
    }
```

- Deleting an event referenced by any booking (confirmed or cancelled) fails with `409 Conflict` due to the foreign-key constraint, preserving customer purchase history.

---

## Project Structure

```text
.
├── .github/workflows/ci.yml          # Automated backend & frontend CI pipeline
├── backend/
│   ├── app/
│   │   ├── auth.py                   # /api/auth/register and /api/auth/login
│   │   ├── bookings.py               # /api/events/:id/book, /api/bookings/me, /cancel
│   │   ├── db.py                     # SQLite schema, WAL mode, and BEGIN IMMEDIATE tx()
│   │   ├── events.py                 # Event CRUD, search filters, and seat top-up
│   │   ├── main.py                   # create_app() FastAPI factory
│   │   └── security.py               # scrypt hashing, JWT HS256, current_user, admin_user
│   ├── tests/                        # Pytest suites (auth, events, bookings, integrity)
│   ├── .env.example                  # Sample environment config (never commit .env)
│   ├── dev.py                        # Local Uvicorn launcher (loads backend/.env)
│   ├── make_admin.py                 # CLI script to promote a registered user to admin
│   └── requirements.txt              # Python dependencies
├── docs/
│   ├── screenshots/                  # Real browser screenshots & index
│   ├── ARCHITECTURE.md               # Sequence diagrams & concurrency notes
│   ├── SUBMISSION_CHECKLIST.md       # Pre-submission audit checklist
│   └── original-claude-test-report.txt
├── frontend/
│   ├── src/
│   │   ├── AdminDashboard.jsx        # Admin metrics, event table, add-seats & delete
│   │   ├── App.jsx                   # Navigation shell, session state & notifications
│   │   ├── Auth.jsx                  # Sign in & create account form
│   │   ├── Bookings.jsx              # Booking history & cancellation dialog
│   │   ├── ConfirmModal.jsx          # Reusable accessible confirmation dialog
│   │   ├── EventForm.jsx             # Create / edit event form
│   │   ├── Events.jsx                # Customer dashboard, search filters & booking flow
│   │   ├── api.js                    # Fetch client with JWT bearer header
│   │   ├── rules.js                  # Pure booking/price/summary domain helpers
│   │   ├── App.test.jsx              # React Testing Library component tests
│   │   └── rules.test.js             # Vitest unit tests
│   ├── package.json
│   └── vite.config.js                # /api proxy to :8000 and Vitest jsdom config
├── prompts/                          # Complete original AI conversation records
├── README.md
└── TEST_REPORT.txt                   # Verified backend, frontend & E2E test outputs
```

---

## Windows Installation & Execution

### Prerequisites
- Python 3.12+ (verified on Python 3.12.4)
- Node.js 22+ (verified on Node v24.14.1, npm 11.11.0)
- Git

### 1. Install Dependencies

Run from the repository root in Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci --prefix frontend
```

### 2. Environment Configuration

Copy `backend/.env.example` to `backend/.env` and set a strong `JWT_SECRET` so active user sessions survive backend restarts:

```powershell
Copy-Item backend/.env.example backend/.env
.\.venv\Scripts\python.exe -c "import secrets; print('JWT_SECRET=' + secrets.token_hex(32))"
```

Replace the placeholder `JWT_SECRET` in `backend/.env` with the generated hex string. Never commit `backend/.env`, `JWT_SECRET`, or `*.db` files (all are excluded in `.gitignore`). If `backend/.env` is omitted, `backend/dev.py` generates an ephemeral secret in memory at startup.

### 3. Run the Backend & Frontend

Terminal 1 (repository root):

```powershell
.\.venv\Scripts\python.exe backend/dev.py
```

Terminal 2 (repository root):

```powershell
npm run dev --prefix frontend -- --host 127.0.0.1 --port 5173
```

- **Frontend**: `http://127.0.0.1:5173/`
- **Backend API**: `http://127.0.0.1:8000`
- **Swagger Documentation**: `http://127.0.0.1:8000/docs`

### 4. Customer & Admin Account Setup

1. Open `http://127.0.0.1:5173/`, switch to **Create account**, and register an admin user (for example, `admin@example.com`).
2. Promote that user locally from the repository root, then log out and sign in again to obtain an admin JWT:
   ```powershell
   .\.venv\Scripts\python.exe backend/make_admin.py admin@example.com
   ```
3. Register a separate customer account (for example, `customer@example.com`) through the UI to test customer permissions and booking flows.

---

## API Endpoints

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Registers user; normalizes email lowercase; rejects duplicates (`409`) and blank/short passwords (`422`). |
| `POST` | `/api/auth/login` | Public | Verifies credentials; returns `{ token, is_admin, email }` or `401`. |
| `GET` | `/api/events` | Authenticated | Lists upcoming events (`starts_at > now`) ordered by start time. `?include_past=true` is Admin-only (`403` otherwise). |
| `GET` | `/api/events/search` | Authenticated | Filters upcoming events by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price`. |
| `POST` | `/api/events` | Admin only | Creates an event (`201`). Rejects duplicate `code` (`409`) and blank strings (`422`). |
| `PUT` | `/api/events/:id` | Admin only | Updates event details. Preserves current `seats` when `seats` is omitted; rejects duplicate `code` (`409`). |
| `DELETE` | `/api/events/:id` | Admin only | Deletes an event (`204`). Returns `409` if any booking exists. |
| `POST` | `/api/events/:id/add-seats` | Admin only | Atomically adds positive whole-number seats (`seats >= 1`). |
| `POST` | `/api/events/:id/book` | Authenticated | Books positive whole-number tickets (`201`). Rejects past events or insufficient seats (`409`). |
| `GET` | `/api/bookings/me` | Authenticated | Lists only the authenticated user's bookings (newest first) with event metadata. |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancels a confirmed booking before `starts_at` and restores seats once (`403` for non-owners, `409` if started or already cancelled). |

---

## Business Rules, Concurrency & Security

### Booking & Cancellation Rules
- Event `code` must be unique across creation and updates (`409 Conflict`).
- Ticket quantity must be a positive whole number (`StrictInt >= 1`); floats, strings, zero, and negative values return `422` without altering seat availability.
- Booking quantity cannot exceed available seats, and past events (`starts_at <= now()`) cannot be booked (`409`).
- Each booking records `user_id`, `event_id`, `tickets`, `total_price` (`ticket_price * tickets` captured at booking time), `booked_at`, and `status`.
- Only the booking owner can cancel (`403` otherwise), only before the event starts (`409`), and duplicate cancellations are rejected (`409`).

### Database Transactions & Concurrency Handling
- All mutating endpoints acquire SQLite's write lock up front using `with tx(db):` (`BEGIN IMMEDIATE` in `backend/app/db.py`), with `PRAGMA journal_mode = WAL` and `PRAGMA busy_timeout = 5000`.
- Because the write lock is acquired *before* reading `starts_at`, `ticket_price`, or `seats`, concurrent requests cannot suffer time-of-check-to-time-of-use (TOCTOU) races when two users book the last seats simultaneously, when an admin changes an event's start time during booking/cancellation, or when duplicate cancellation requests arrive concurrently.
- Seat decrements use an atomic guard (`UPDATE events SET seats = seats - ? WHERE id=? AND seats >= ?`), and cancellation transitions guard status (`UPDATE bookings SET status='cancelled' WHERE id=? AND status='confirmed'`).

### Authentication & Security
- Passwords are salted with 16 random bytes (`os.urandom(16)`) and hashed using `hashlib.scrypt` (`n=2^14, r=8, p=1`), verified in constant time with `hmac.compare_digest`.
- JWTs are signed with `HS256` and require both `sub` (user ID) and `exp` (8-hour expiry) via `options={"require": ["sub", "exp"]}` in `backend/app/security.py`, followed by a live database lookup to confirm the user still exists and to read `is_admin`.
- All SQL statements use parameterized bindings (`?` or `:name`), eliminating SQL injection.

---

## SOLID Principles Applied

- **Single Responsibility Principle (SRP)**: `auth.py`, `events.py`, and `bookings.py` separate API domains; `security.py` isolates password hashing and JWT verification; `db.py` isolates schema and transaction management; on the frontend, pure business/formatting rules live in `rules.js`, reusable modal UI in `ConfirmModal.jsx`, and API transport in `api.js`.
- **Open/Closed Principle (OCP)**: Event search filters in `events.py` are assembled declaratively from a `(sql_clause, value)` list, and `ConfirmModal.jsx` accepts props/children so booking, cancellation, and deletion confirmations extend behavior without duplicating dialog code.
- **Interface Segregation & Dependency Inversion (ISP/DIP)**: FastAPI route handlers depend on narrow, injected dependencies (`get_db`, `current_user`, `admin_user`) rather than constructing database connections or parsing tokens inline, enabling isolated test databases via `create_app(db_path, secret)` in `backend/tests/conftest.py`.

---

## Red-Green-Refactor (TDD) History

All core features and hardening fixes follow genuine failing-test-first commits preserved in Git history:

1. **Auth & JWT Validation**:
   - `9cf460c` (`test: add failing auth tests`) → `78990af` (`feat: register and login with JWT`)
   - `cfc1903` (`test: cover token claims and concurrent booking invariants` — 2 JWT claim tests failed before fix) → `dd2ef91` (`fix: require subject and expiry in JWT validation`)
2. **Events & Bookings Rules**:
   - `e9eae56` (`test: add failing event tests`) → `44288f3` (`feat: event management and search`)
   - `1dcbe85` (`test: add failing booking tests`) → `7c37a68` (`feat: booking and cancellation rules`)
3. **Transaction Boundaries, Search & Validation Hardening**:
   - `8bb457d` (`test: add failing backend tests for validation, search, and transaction boundaries` — 8 failing, 24 passing) → `1b323b5` (`feat: harden SQLite transactions, validation, search, and admin event controls` — 32 passing, 100% coverage)
4. **EventSphere Frontend Rules & Components**:
   - `63c4c4b` (`test: add failing UI rule tests`) → `37858df` (`feat: booking and cancel button rules`)
   - `7569d1d` (`test: add failing EventSphere frontend rule and component tests` — 3 rule failures + missing component suite) → `45ac796` (`feat: upgrade frontend to EventSphere UI with component tests` — 11 passing)

---

## Testing & Verification Results

Run all automated checks from the repository root:

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing
cd ..
npm test --prefix frontend
npm run build --prefix frontend
```

Actual verified results on Windows (Python 3.12.4, Node v24.14.1):
- **Backend Pytest**: **32 passed** in 20.76s, **100% statement coverage** (251/251 statements across all 7 files in `backend/app/`).
- **Frontend Vitest**: **11 passed** across 2 test files (`rules.test.js`: 5, `App.test.jsx`: 6) in 9.05s.
- **Frontend Production Build**: `vite build` succeeded cleanly (`dist/assets/index-DZgOto9V.js` 174.65 kB, `dist/assets/index-DniAvjS1.css` 23.03 kB).
- **Live Browser & Persistence Check**: Verified Swagger `/docs`, admin event creation & seat top-up, customer registration, booking price preview & modal confirmation, cancellation & seat restoration, mobile viewport (`390x844`, no horizontal overflow), and SQLite persistence across a backend restart. Full output is recorded in [TEST_REPORT.txt](TEST_REPORT.txt).

---

## Application Screenshots

| Login & Registration | Customer Dashboard & Price Preview |
| --- | --- |
| ![Login Screen](docs/screenshots/01-login-screen.png) | ![Customer Events](docs/screenshots/02-customer-events.png) |

| Booking Confirmation Modal | My Bookings & Cancellation |
| --- | --- |
| ![Booking Confirmation](docs/screenshots/03-booking-confirmation.png) | ![My Bookings](docs/screenshots/04-my-bookings.png) |

| Admin Dashboard | Mobile Responsive (390x844) |
| --- | --- |
| ![Admin Dashboard](docs/screenshots/05-admin-dashboard.png) | ![Mobile Responsive](docs/screenshots/06-mobile-responsive.png) |

---

## GitHub Actions CI Workflow

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every `push` and `pull_request` with two independent jobs:
- **backend**: Sets up Python 3.12, installs `backend/requirements.txt`, and executes `pytest -v --cov=app --cov-report=term-missing`.
- **frontend**: Sets up Node 22, installs `frontend/package-lock.json` via `npm ci`, runs `npm test`, and builds `npm run build`.

---

## Design Decisions & Tradeoffs

1. **`BEGIN IMMEDIATE` Write Locks**: Acquiring SQLite's write lock before reads prevents TOCTOU race conditions between admin schedule edits and customer bookings/cancellations. Tradeoff: write transactions serialize, though WAL mode keeps concurrent reads non-blocking.
2. **Whole-Rupee Integer Pricing (`StrictInt`)**: Ticket prices use integer INR rupees (`>= 0`) instead of floating-point numbers, eliminating rounding bugs (`0.1 + 0.2`) without decimal serialization complexity. Supporting fractional currency or taxes later is straightforward by migrating storage to integer paise or `Decimal`.
3. **Preserving Booking History on Event Delete**: Events referenced by bookings return `409 Conflict` on delete instead of cascading deletes, preserving receipts and auditability. A future enhancement could add soft archiving (`is_archived`).
4. **Optional `seats` on `PUT /api/events/:id`**: Treating `seats` as optional on update (`EventUpdate`) and omitting it from the admin edit form prevents an admin editing a title or price from overwriting seats booked concurrently by customers. Capacity increases go through `/api/events/:id/add-seats`.
5. **Frontend Dev-Dependency Audit Tradeoff**: `npm audit --omit=dev` reports **0 production vulnerabilities**. Remaining `npm audit` notices exist only in dev-time `vite@5.4.21` / `vitest@2.1.9` / `esbuild` packages whose fixes require breaking major upgrades (`vite@8`, `vitest@5`); keeping the Tailwind 3 + Vite 5 toolchain avoids unnecessary breakage.

---

## Known Limitations

- Single-node SQLite (`tickets.db`) requires persistent disk storage in deployment and is unsuitable for ephemeral serverless filesystems.
- Email verification, password reset, and login rate-limiting are outside the scope of this assessment.
- Admin role elevation uses the local CLI helper (`backend/make_admin.py`) rather than an unauthenticated registration flag.

---

## My AI Usage

### Tool Contributions
- **Claude**: Generated the initial full-stack starter implementation (`backend/`, `frontend/`), initial Pytest suite, initial Vitest rule tests, and starter setup notes. All original commits and `Co-authored-by: Claude <AI@users.noreply.github.com>` trailers are preserved.
- **ChatGPT**: Evaluated alternative starters, selected the Claude full-stack base, added regression tests for missing JWT `sub`/`exp` claims and concurrent booking/cancellation invariants, fixed JWT validation, and configured GitHub Actions CI (`Co-authored-by: ChatGPT <AI@users.noreply.github.com>`).
- **Antigravity (Gemini)**: Audited the repository and Windows environment; applied Red-Green TDD to add `BEGIN IMMEDIATE` transaction serialization, email normalization, blank-input validation, admin `include_past` filtering, `booking_count` reporting, and safe `PUT` seat preservation (32 Pytest tests, 100% coverage); redesigned the frontend into **EventSphere** with React Testing Library component tests (11 Vitest tests); fixed a relative `DB_PATH` resolution bug in `backend/make_admin.py` and a Tailwind v3 `backdrop-blur-xs` class issue caught during browser verification; ran headless Chrome E2E and restart persistence checks; captured real screenshots; and organized documentation (`Co-authored-by: Gemini <AI@users.noreply.github.com>`).

### AI Mistakes & Limitations Caught During Review
- `bookings.py` originally checked `starts_at <= now()` outside the SQLite write transaction, creating a narrow race window against concurrent admin updates; resolved with `tx(db)` (`BEGIN IMMEDIATE`).
- `make_admin.py` originally resolved relative `DB_PATH` values from the caller's working directory instead of `backend/`, causing a `no such table: users` error when run from the repository root with `backend/.env` loaded.
- Automated headless browser verification caught `.local` email rejection by `email-validator` and an unsupported Tailwind v4 `backdrop-blur-xs` utility class.

### Candidate Personal Review & Reflection (Complete Before Submission)
> **TODO — Replace these prompts with your own honest answers in your own words before pushing:**
> 1. **Code & Architecture Review**: Which backend and frontend files did you personally read and trace end-to-end, and how did you verify the booking/cancellation flow yourself?
> 2. **Manual Testing Experience**: What did you test manually in your browser (customer booking, cancellation, admin event management, mobile view), and did anything surprise you?
> 3. **Where AI Helped vs. Needed Guidance**: What parts did AI accelerate well, and which bugs or design tradeoffs required your review or correction?
> 4. **Key Learning**: What is the main software craftsmanship or TDD takeaway you are carrying into the Incubyte interview?

### Original AI Conversation Records
Complete, unedited AI session exports or share links belong in [`prompts/`](prompts/README.md). See [`prompts/README.md`](prompts/README.md) for instructions on adding the exports from Claude, ChatGPT, and Antigravity.

---

## Author

- **Narayan Prasad Maurya**
- Repository: `incubyte-event-ticket-booking-system`
