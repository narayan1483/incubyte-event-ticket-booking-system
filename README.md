# EventSphere — Event Ticket Booking System

EventSphere is a full-stack event discovery and ticket booking web application built for the **Incubyte Software Craftsperson Apprenticeship** assessment.

## Overview

Event organizers need a reliable way to publish upcoming events, manage pricing, and control seat inventory without overselling under concurrent traffic. Customers need a clear, responsive interface to search upcoming events, preview ticket costs, confirm bookings safely, and cancel eligible reservations before an event starts.

EventSphere uses a FastAPI + SQLite backend with serialized write transactions (`BEGIN IMMEDIATE`) and JWT role-based access control, paired with a React + Tailwind CSS frontend.

---

## Features

### Customer Features
- **Authentication**: Account registration and sign-in with lowercase email normalization, minimum 8-character non-blank password validation, password confirmation during sign-up, and a password visibility toggle.
- **Customer Dashboard**: Welcome banner, upcoming event cards with category and event code badges, color-coded seat availability indicators, and search filters for event name, venue, category, date range, and price range (with inverted-range validation).
- **Safe Ticket Booking**: Positive whole-number ticket selection, live total price preview, and an accessible confirmation modal before submission. Sold-out and already-started events are disabled.
- **My Bookings**: Displays confirmed and cancelled reservations with purchase-time total price, booking timestamp, event schedule, `All / Confirmed / Cancelled` status filters, and confirmation-guarded cancellation for upcoming confirmed bookings.

### Admin Features
- **Protected Admin Dashboard**: Accessible only to users with `is_admin = 1` (enforced independently by backend dependencies returning `403 Forbidden`).
- **Live Summary Metrics & Filters**: Real-time summary cards (total/upcoming events, available seats, sold-out upcoming events, total bookings) and `All / Upcoming / Past` event filters.
- **Event Management**: Create events with case-insensitive unique codes, edit event metadata without overwriting concurrent customer seat deductions, add seats atomically, and delete events that have no booking history.

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser (React 18 + Tailwind CSS)"] -->|"HTTP /api/* (Vite Proxy :5173)"| API["FastAPI Application (:8000)"]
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

Sequence diagrams for authentication, concurrent booking, and cancellation are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Technology Stack

- **Backend**: Python 3.12, FastAPI, Pydantic v2 (`EmailStr`, `AwareDatetime`, `StrictInt`), SQLite (WAL mode), PyJWT (`HS256`), `hashlib.scrypt`, Uvicorn.
- **Frontend**: React 18, Vite 5, Tailwind CSS 3, HTML5, CSS3.
- **Testing**: Pytest + `pytest-cov` (backend), Vitest + jsdom + React Testing Library (frontend).
- **CI**: GitHub Actions (`.github/workflows/ci.yml`).

---

## Database Schema

Defined in [`backend/app/db.py`](backend/app/db.py) with `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, `PRAGMA journal_mode = WAL`, and a case-insensitive unique index (`idx_events_code_nocase` on `events(code COLLATE NOCASE)`):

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
        TEXT code UK "NOT NULL, COLLATE NOCASE index"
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
│   ├── dev.py                     # Local Uvicorn launcher (loads backend/.env)
│   ├── make_admin.py                 # CLI script to promote a registered user to admin
│   └── requirements.txt              # Python dependencies
├── docs/
│   ├── screenshots/                  # Real browser screenshots & index
│   ├── ARCHITECTURE.md               # Sequence diagrams & concurrency notes
│   ├── INTERVIEW_PREPARATION.md      # Technical & craftsmanship study guide
│   ├── SUBMISSION_CHECKLIST.md       # Pre-submission audit checklist
│   └── original-claude-test-report.txt
├── frontend/
│   ├── src/
│   │   ├── AdminDashboard.jsx        # Admin metrics, event table, filters & controls
│   │   ├── App.jsx                   # Navigation shell, session state & notifications
│   │   ├── Auth.jsx                  # Sign in & create account form
│   │   ├── Bookings.jsx              # Booking history, status filters & cancellation
│   │   ├── ConfirmModal.jsx          # Reusable accessible confirmation dialog
│   │   ├── EventForm.jsx             # Create / edit event form
│   │   ├── Events.jsx                # Customer dashboard, search filters & booking flow
│   │   ├── FilterPills.jsx           # Shared accessible filter toggle pills
│   │   ├── api.js                    # Fetch client with JWT bearer header
│   │   ├── rules.js                  # Pure booking/seat/price/summary helpers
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

From the repository root in Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci --prefix frontend
```

### 2. Environment Configuration

Copy `backend/.env.example` to `backend/.env` and configure a random `JWT_SECRET` so active user sessions persist across backend restarts:

```powershell
Copy-Item backend/.env.example backend/.env
.\.venv\Scripts\python.exe -c "import secrets; print('JWT_SECRET=' + secrets.token_hex(32))"
```

Replace the placeholder `JWT_SECRET` in `backend/.env` with the generated hex string. Never commit `backend/.env`, `JWT_SECRET`, or `*.db` files (excluded in `.gitignore`). If `backend/.env` is omitted, `backend/dev.py` generates an ephemeral secret at startup.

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

### 4. Admin & Customer Setup

1. Open `http://127.0.0.1:5173/`, switch to **Create account**, and register an admin account.
2. Promote that account from the repository root, then log out and sign in again to refresh the JWT:
   ```powershell
   .\.venv\Scripts\python.exe backend/make_admin.py admin@example.com
   ```
3. Register a separate customer account through the UI to test customer workflows and role boundaries.

---

## API Endpoints

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Registers user; normalizes email lowercase; rejects duplicates (`409`) and invalid inputs (`422`). |
| `POST` | `/api/auth/login` | Public | Verifies credentials; returns `{ token, is_admin, email }` or `401`. |
| `GET` | `/api/events` | Authenticated | Lists upcoming events (`starts_at > now`). `?include_past=true` is Admin-only (`403` otherwise). |
| `GET` | `/api/events/search` | Authenticated | Filters upcoming events by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price`. Rejects inverted price/date ranges (`422`). |
| `POST` | `/api/events` | Admin only | Creates an event (`201`). Normalizes `code` uppercase; rejects case-insensitive duplicates (`409`). |
| `PUT` | `/api/events/:id` | Admin only | Updates event details. Preserves current `seats` when omitted; rejects duplicate codes (`409`). |
| `DELETE` | `/api/events/:id` | Admin only | Deletes an event (`204`). Returns `409` if any booking exists. |
| `POST` | `/api/events/:id/add-seats` | Admin only | Atomically adds positive whole-number seats (`seats >= 1`). |
| `POST` | `/api/events/:id/book` | Authenticated | Books positive whole-number tickets (`201`). Rejects past events or insufficient seats (`409`). |
| `GET` | `/api/bookings/me` | Authenticated | Lists current user's bookings (newest first). Optional `?status=confirmed\|cancelled` (`422` otherwise). |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancels a confirmed booking before `starts_at` and restores seats once (`403` non-owner, `409` started/already cancelled). |

---

## Business Rules, Transactions & Security

### Booking & Cancellation Rules
- Event `code` is trimmed, normalized to uppercase, and enforced case-insensitively unique across creation and updates (`409 Conflict`). Self-updates retaining the same code succeed (`200 OK`).
- Ticket quantity must be a positive whole number (`StrictInt >= 1`); zero, negative values, floats, and strings return `422` without modifying seats.
- Booking quantity cannot exceed available seats, and past events (`starts_at <= now()`) cannot be booked (`409`).
- Each booking records `user_id`, `event_id`, `tickets`, `total_price` (`ticket_price * tickets` captured at purchase time), `booked_at`, and `status`.
- Only the booking owner can cancel (`403` otherwise), only before `starts_at` (`409`), and duplicate cancellations are rejected (`409`).

### Database Transactions & Concurrency
- All mutating endpoints acquire SQLite's write lock up front with `with tx(db):` (`BEGIN IMMEDIATE` in `backend/app/db.py`), paired with `PRAGMA journal_mode = WAL` and `PRAGMA busy_timeout = 5000`.
- Acquiring the write lock before reading `starts_at`, `ticket_price`, or `seats` prevents time-of-check-to-time-of-use (TOCTOU) races during concurrent bookings, duplicate cancellations, and simultaneous admin schedule updates.
- Seat decrements check availability in the `UPDATE` (`WHERE id=? AND seats >= ?`), and cancellation transitions guard status (`WHERE id=? AND status='confirmed'`).

### Authentication & Security
- Passwords use per-user 16-byte random salts with `hashlib.scrypt` (`n=2^14, r=8, p=1`) and constant-time `hmac.compare_digest` verification.
- `HS256` JWTs require both `sub` and `exp` (8-hour lifetime) via `options={"require": ["sub", "exp"]}` in `backend/app/security.py`, followed by a live database lookup to confirm the user exists and read `is_admin`.
- All SQL queries are parameterized (`?` or `:name`).

---

## TDD Examples From Git History

Every feature and improvement followed genuine failing-test-first (**Red → Green → Refactor**) commits:

1. **Initial Auth, Events & Bookings** (Claude):
   - `9cf460c` (`test: add failing auth tests`) → `78990af` (`feat: register and login with JWT`)
   - `e9eae56` (`test: add failing event tests`) → `44288f3` (`feat: event management and search`)
   - `1dcbe85` (`test: add failing booking tests`) → `7c37a68` (`feat: booking and cancellation rules`)
2. **JWT Claims & Concurrency Regression** (ChatGPT):
   - `cfc1903` (`test: cover token claims and concurrent booking invariants`) → `dd2ef91` (`fix: require subject and expiry in JWT validation`)
3. **Transaction Boundaries & EventSphere UI** (Gemini):
   - `8bb457d` (`test: add failing backend tests for validation, search, and transaction boundaries`) → `1b323b5` (`feat: harden SQLite transactions, validation, search, and admin event controls`)
   - `7569d1d` (`test: add failing EventSphere frontend rule and component tests`) → `45ac796` (`feat: upgrade frontend to EventSphere UI with component tests`)
4. **Five Craftsmanship Improvements** (Gemini):
   - Task 1: `804500e` (`test: add failing tests for case-insensitive unique event codes`) → `991cca6` (`feat: enforce case-insensitive unique event codes at API and DB levels`)
   - Task 2: `434b94a` (`test: add failing search range validation tests...`) → `c826107` (`feat: validate search price and date ranges on backend and frontend`)
   - Task 3: `ac209b3` (`test: add failing unit tests for seat status and price validation rules`) → `4e5029f` (`feat: extract seat status logic and harden price/quantity validation`)
   - Task 4: `54a58f2` (`test: add failing tests for booking status filters`) → `10603df` (`feat: add confirmed and cancelled booking status filters`)
   - Task 5 & Refactor: `80a599f` (`test: add failing AdminDashboard event filter tests`) → `4821157` (`feat: add All, Upcoming, and Past filters to AdminDashboard`) → `430d8c8` (`refactor: extract shared FilterPills component across Bookings and AdminDashboard`)

---

## Verified Test Results

Run all automated suites from the repository root:

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing
cd ..
npm test --prefix frontend
npm run build --prefix frontend
```

Actual verified results on Windows (Python 3.12.4, Node v24.14.1):
- **Backend Pytest**: **37 passed** in 21.96s, **100% statement coverage** (265/265 statements across all 7 modules in `backend/app/`).
- **Frontend Vitest**: **15 passed** across 2 test files (`rules.test.js`: 6, `App.test.jsx`: 9) in 10.06s.
- **Frontend Production Build**: `vite build` succeeded cleanly (`dist/assets/index-DBzWsm58.js` 176.77 kB, `dist/assets/index-CY-9NGZ0.css` 23.06 kB).
- **Live Browser & Persistence Check**: Verified Swagger `/docs`, admin event creation, seat top-up, admin `All / Upcoming / Past` filters, customer registration, price preview, modal booking confirmation, cancellation & seat restoration, `My Bookings` status filters, case-insensitive duplicate rejection (`409`), inverted range rejection (`422`), mobile layout (`390x844`, no horizontal overflow), and SQLite persistence across a backend restart. Full output is in [TEST_REPORT.txt](TEST_REPORT.txt).

---

## Application Screenshots

| Login & Registration | Customer Dashboard & Price Preview |
| --- | --- |
| ![Login Screen](docs/screenshots/01-login-screen.png) | ![Customer Events](docs/screenshots/02-customer-events.png) |

| Booking Confirmation Modal | My Bookings & Status Filters |
| --- | --- |
| ![Booking Confirmation](docs/screenshots/03-booking-confirmation.png) | ![My Bookings](docs/screenshots/04-my-bookings.png) |

| Admin Dashboard & Event Filters | Mobile Responsive (390x844) |
| --- | --- |
| ![Admin Dashboard](docs/screenshots/05-admin-dashboard.png) | ![Mobile Responsive](docs/screenshots/06-mobile-responsive.png) |

---

## CI/CD Workflow

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every `push` and `pull_request` (including `main`) with two jobs:
- **backend**: Installs `backend/requirements.txt` on Python 3.12 and runs `pytest -v --cov=app --cov-report=term-missing`.
- **frontend**: Installs `frontend/package-lock.json` via `npm ci` on Node 22, runs `npm test`, and builds `npm run build`.

---

## Technical Design Decisions

1. **`BEGIN IMMEDIATE` Write Locks**: Prevents TOCTOU races between admin schedule updates and customer bookings/cancellations while WAL mode keeps concurrent reads non-blocking.
2. **Whole-Rupee Integer Pricing (`StrictInt`)**: Keeps ticket math exact without floating-point rounding drift. Supporting fractional prices or taxes later is straightforward by migrating to integer paise or `Decimal`.
3. **Booking History Preservation on Event Delete**: Events referenced by bookings return `409 Conflict` instead of cascading deletes, preserving receipts and auditability.
4. **Safe `seats` Handling on Edit**: `PUT /api/events/:id` treats `seats` as optional (`EventUpdate`) and the Admin Edit form omits `seats` so metadata updates never overwrite concurrent customer bookings.
5. **Frontend Dev-Dependency Audit Tradeoff**: `npm audit --omit=dev` reports **0 production vulnerabilities**. Remaining `npm audit` notices exist only in dev-time `vite@5.4.21` / `vitest@2.1.9` / `esbuild` packages whose upgrades require breaking major version jumps (`vite@8`, `vitest@5`).

---

## Known Limitations

- Single-node SQLite (`tickets.db`) requires persistent disk storage in deployment and is unsuitable for ephemeral serverless filesystems.
- Email verification, password reset, and login rate-limiting are outside the scope of this assessment.
- Admin role promotion is performed via the local CLI (`backend/make_admin.py`) rather than an unauthenticated signup flag.

---

## My AI Usage

### Tool Contributions
- **Claude (Starter Base)**: The initial full-stack starter commits (`9cf460c`–`345969b`), initial Pytest suite, initial Vitest rule tests, and starter setup notes came from a Claude-co-authored starter implementation brought into the repository (`Co-authored-by: Claude <AI@users.noreply.github.com>`). The candidate did not run a separate direct Claude web chat.
- **ChatGPT**: Evaluated starter approaches, selected the single clean base, added regression tests for missing JWT `sub`/`exp` claims and concurrent booking/cancellation invariants, fixed JWT validation, and configured GitHub Actions CI (`Co-authored-by: ChatGPT <AI@users.noreply.github.com>`).
- **Antigravity (Gemini)**: Audited the repository and Windows environment; hardened SQLite transactions (`BEGIN IMMEDIATE`), email/text validation, and admin controls; redesigned the UI into **EventSphere**; implemented all five TDD improvements (case-insensitive unique event codes with `idx_events_code_nocase`, backend/frontend search range validation, extracted `getSeatStatus` and price validation in `rules.js`, `GET /api/bookings/me?status=...` filtering, Admin Dashboard `All / Upcoming / Past` filters, and shared `FilterPills` refactor); fixed `make_admin.py` relative `DB_PATH` resolution and Tailwind v3 `backdrop-blur-sm`; executed live Chrome E2E verification and screenshot capture; and authored supporting documentation (`Co-authored-by: Gemini <AI@users.noreply.github.com>`).

### AI Issues Caught & Resolved During Verification
- `bookings.py` originally checked `starts_at <= now()` outside SQLite's write lock; fixed with `tx(db)` (`BEGIN IMMEDIATE`).
- `make_admin.py` originally resolved relative `DB_PATH` from the caller's working directory instead of `backend/`, fixed to resolve relative paths from `backend/`.
- Live browser checks caught `.local` email rejection by `email-validator` and an unsupported `backdrop-blur-xs` class in Tailwind v3.

### My Personal Review & Reflection (To Be Completed Before Submission)
> **TODO — Replace these questions with your own honest answers in your own words before pushing:**
> 1. **What I personally reviewed and traced**: Which backend and frontend files did I read end-to-end, and how did I verify the booking/cancellation flow?
> 2. **What I tested manually in the browser**: What did I verify myself across Customer Dashboard, My Bookings, Admin Dashboard, and mobile layout?
> 3. **How I guided AI and caught issues**: Where did AI speed up my work, and which bugs, edge cases, or design tradeoffs did I review or fix?
> 4. **What I learned**: What is my main takeaway on TDD, SQLite transactions, and software craftsmanship?

### Original AI Conversation Records
Complete, unedited original records for the candidate's sessions are indexed in [`prompts/README.md`](prompts/README.md):
- [`prompts/chatgpt-share-link.txt`](prompts/chatgpt-share-link.txt) (ChatGPT public share link)
- [`prompts/antigravity-transcript.jsonl`](prompts/antigravity-transcript.jsonl) (Antigravity / Gemini session transcript with permitted local path and demo-password redactions)

---

## Author

- **Narayan Prasad Maurya**
- Repository: `incubyte-event-ticket-booking-system`
