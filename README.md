# EventSphere — Event Ticket Booking System

A full-stack event discovery and ticket booking platform built for the **Incubyte Software Craftsperson Apprenticeship** assessment. Customers can register, log in, search upcoming events with multi-criteria filters, preview ticket totals, book seats safely under concurrent load, and cancel eligible bookings. Administrators manage events, pricing, and seat capacity through a dedicated Admin Dashboard.

---

## Features

### Customer Experience
- **Authentication**: Registration and login with email normalization, password validation, password visibility toggle, and JWT-based session handling.
- **Customer Dashboard**: Personalized welcome banner, upcoming event cards with category & event code badges, color-coded seat availability indicators, and responsive search/filter controls (event name, venue, category, date range, and price range).
- **Safe Booking Flow**: Positive whole-number ticket selection, live booking total preview, and an accessible confirmation dialog before submission. Sold-out and already-started events cannot be booked.
- **My Bookings**: Displays confirmed and cancelled bookings with purchase-time total price, booking timestamp, event details, and confirmation-guarded cancellation for eligible upcoming bookings.

### Admin Experience
- **Role-Based Access Control**: Strictly enforced on the backend (`403 Forbidden` for non-admin users) and reflected in the UI navigation.
- **Admin Dashboard**: Real-time summary metrics (total/upcoming events, available seats, sold-out upcoming events, total bookings) and an event management table.
- **Event Management**: Create events with unique event codes, edit event details safely without clobbering concurrent customer seat bookings, add seats atomically, and delete unused events while preserving booking history (`409 Conflict` when bookings exist).

---

## Technology Stack

- **Backend**: Python 3.12, FastAPI, Pydantic v2 (`EmailStr`, `AwareDatetime`, `StrictInt`), SQLite (persistent file with WAL mode & `BEGIN IMMEDIATE` write locks), PyJWT (`HS256`), `hashlib.scrypt` password hashing, Uvicorn.
- **Frontend**: React 18, Vite 5, Tailwind CSS 3, HTML5, CSS3.
- **Testing**: Pytest + `pytest-cov` (backend), Vitest + jsdom + React Testing Library (frontend).
- **CI**: GitHub Actions (`.github/workflows/ci.yml`).

---

## System Architecture

```text
+---------------------------+        /api proxy        +-----------------------------+
|  EventSphere React SPA    | -----------------------> |   FastAPI REST API          |
|  (Vite on :5173)          |   JSON + Bearer JWT      |   (Uvicorn on :8000)        |
|                           |                          |                             |
|  - Auth (Sign In/Up)      |                          |  - auth.py   (scrypt + JWT) |
|  - Events (Search & Book) |                          |  - events.py (CRUD/Search)  |
|  - Bookings (History/Cxl) |                          |  - bookings.py (Book/Cancel)|
|  - AdminDashboard         |                          |  - security.py (RBAC/JWT)   |
+---------------------------+                          +--------------+--------------+
                                                                      |
                                                         Parameterized SQL +
                                                         BEGIN IMMEDIATE TX
                                                                      |
                                                       +--------------v--------------+
                                                       |  SQLite (tickets.db, WAL)   |
                                                       |  users | events | bookings  |
                                                       +-----------------------------+
```

---

## Database Design

SQLite schema defined in [`backend/app/db.py`](backend/app/db.py) with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`:

1. **`users`**: `id` (PK), `email` (`TEXT UNIQUE NOT NULL`, stored lowercase), `password` (`scrypt` `salt:digest`), `is_admin` (`INTEGER NOT NULL DEFAULT 0`).
2. **`events`**: `id` (PK), `code` (`TEXT UNIQUE NOT NULL`), `name`, `venue`, `category`, `starts_at` (ISO-8601 UTC string), `ticket_price` (`INTEGER`, whole rupees), `seats` (`INTEGER CHECK(seats >= 0)`).
3. **`bookings`**: `id` (PK), `user_id` (`REFERENCES users(id)`), `event_id` (`REFERENCES events(id)`), `tickets` (`INTEGER`), `total_price` (`INTEGER`, snapshot of `ticket_price * tickets` at purchase time), `booked_at` (UTC timestamp), `status` (`'confirmed'` or `'cancelled'`).

---

## Project Structure

```text
.
├── .github/workflows/ci.yml       # Backend & frontend CI checks
├── backend/
│   ├── app/
│   │   ├── auth.py                # Registration & login endpoints
│   │   ├── bookings.py            # Booking, user history, & cancellation endpoints
│   │   ├── db.py                  # SQLite schema, connection, WAL & BEGIN IMMEDIATE tx
│   │   ├── events.py              # Event CRUD, search filters, & seat top-up
│   │   ├── main.py                # FastAPI app factory
│   │   └── security.py            # scrypt hashing, JWT encode/decode, RBAC dependencies
│   ├── tests/                     # Pytest suite (auth, events, bookings, concurrency/integrity)
│   ├── .env.example               # Example environment variables (never commit .env)
│   ├── dev.py                     # Local Uvicorn dev launcher
│   ├── make_admin.py              # CLI helper to promote a registered user to admin
│   └── requirements.txt           # Python dependencies
├── docs/
│   ├── screenshots/               # Real browser screenshots of the running app
│   ├── original-claude-test-report.txt
│   └── SUBMISSION_CHECKLIST.md
├── frontend/
│   ├── src/
│   │   ├── AdminDashboard.jsx     # Admin metrics, table, seat top-up, delete controls
│   │   ├── App.jsx                # Root shell, navigation, session & toast state
│   │   ├── Auth.jsx               # Login & registration form with password toggle
│   │   ├── Bookings.jsx           # Customer booking history & cancellation flow
│   │   ├── ConfirmModal.jsx       # Reusable accessible confirmation dialog
│   │   ├── EventForm.jsx          # Create/Edit event form
│   │   ├── Events.jsx             # Customer dashboard, filters, price preview, booking
│   │   ├── api.js                 # Fetch wrapper with JWT header & error parsing
│   │   ├── rules.js               # Pure domain/formatting/summary helpers
│   │   ├── App.test.jsx           # React Testing Library component tests
│   │   └── rules.test.js          # Vitest unit tests
│   ├── package.json
│   └── vite.config.js             # Dev /api proxy & Vitest jsdom config
├── prompts/                       # Original AI chat exports / share links
├── README.md
└── TEST_REPORT.txt                # Real verified test & build output
```

---

## Prerequisites & Windows Setup

- **Python**: 3.12+ (tested on Python 3.12.4)
- **Node.js & npm**: Node.js 22+ / 24+ (tested on Node v24.14.1, npm 11.11.0)
- **Git**: 2.40+

From the repository root in Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci --prefix frontend
```

### Environment Variables

Copy `backend/.env.example` to `backend/.env` and generate a strong `JWT_SECRET` so logins persist across backend restarts:

```powershell
Copy-Item backend/.env.example backend/.env
.\.venv\Scripts\python.exe -c "import secrets; print('JWT_SECRET=' + secrets.token_hex(32))"
```

> **Note:** Never commit `backend/.env`, `JWT_SECRET` values, or `*.db` files. Both are ignored by `.gitignore`. If `backend/.env` is omitted, `backend/dev.py` generates an ephemeral secret at startup (restarting invalidates older JWTs).

---

## Running the Application Locally

### 1. Start the Backend (Port 8000)

```powershell
.\.venv\Scripts\python.exe backend/dev.py
```

Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Start the Frontend (Port 5173)

In a second PowerShell terminal at the repository root:

```powershell
npm run dev --prefix frontend -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173` (or `http://localhost:5173`).

### 3. Admin Account Setup

Register an account through the EventSphere UI (`Create account`), then promote that user from the repository root and log in again:

```powershell
.\.venv\Scripts\python.exe backend/make_admin.py admin@example.com
```

Create a separate customer account via the UI to verify customer-vs-admin authorization boundaries.

---

## API Endpoint Reference

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new customer account (email normalized lowercase, password >= 8 chars) |
| `POST` | `/api/auth/login` | Public | Authenticate and return `{ token, is_admin, email }` |
| `GET` | `/api/events` | Authenticated | List upcoming events (`?include_past=true` allowed for Admin only) |
| `GET` | `/api/events/search` | Authenticated | Filter upcoming events by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| `POST` | `/api/events` | Admin | Create an event with unique `code` |
| `PUT` | `/api/events/:id` | Admin | Update event fields (preserves existing `seats` if omitted) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event (`409 Conflict` if bookings exist to preserve history) |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add positive whole-number seats |
| `POST` | `/api/events/:id/book` | Authenticated | Book positive whole-number tickets; snapshots `total_price` and decrements seats atomically |
| `GET` | `/api/bookings/me` | Authenticated | List current user's bookings with event metadata and status |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before event start and restore seats once |

---

## Testing & Verification

Run the full backend and frontend suites from the repository root:

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing
cd ..
npm test --prefix frontend
npm run build --prefix frontend
```

### Actual Verified Results

- **Backend (Pytest + `pytest-cov`)**: **32 passed, 100% statement coverage** (251/251 statements across `auth.py`, `bookings.py`, `db.py`, `events.py`, `main.py`, `security.py`).
- **Frontend (Vitest + React Testing Library)**: **11 passed** across 2 test files (`rules.test.js` + `App.test.jsx`).
- **Production Build (Vite 5.4.21)**: Passed cleanly (`dist/` bundle generated).
- **Live Browser E2E & Persistence**: Verified in headless Chrome against Uvicorn (`:8000`) and Vite (`:5173`), including Swagger docs, customer & admin journeys, mobile layout (`390x844`, no horizontal overflow), and SQLite persistence across backend restart.

See [TEST_REPORT.txt](TEST_REPORT.txt) for exact command outputs.

---

## Design Decisions and Tradeoffs

1. **`BEGIN IMMEDIATE` Write Locks for Concurrency**: All mutating operations (`book`, `cancel`, `add`, `update`, `delete`, `add_seats`) run inside `tx(db)` (`BEGIN IMMEDIATE`), acquiring SQLite's write lock before reading `starts_at`, `ticket_price`, or `seats`. This prevents TOCTOU race conditions during concurrent customer bookings, duplicate cancellations, or simultaneous admin schedule updates. Tradeoff: write transactions serialize cleanly; SQLite WAL mode + `busy_timeout = 5000` keep concurrent reads fast.
2. **Whole-Rupee Integer Pricing (`StrictInt`)**: Ticket prices are stored and computed in whole INR rupees (`>= 0`). This eliminates IEEE-754 floating-point rounding bugs without adding decimal serialization overhead. If fractional currency, taxes, or promo discounts are introduced later, migrating to integer paise (`100` = ₹1.00) or `Decimal` is straightforward.
3. **Booking History Preservation on Event Deletion**: Events referenced by any booking (confirmed or cancelled) cannot be deleted (`409 Conflict`), enforced by SQLite `FOREIGN KEY` constraints and surfaced cleanly in the Admin Dashboard. Tradeoff: admins cannot hard-delete events with historical sales; a future enhancement could add soft-archiving (`is_archived`).
4. **Safe Seat Preservation on Event Edit**: `PUT /api/events/:id` treats `seats` as optional (`EventUpdate`), and the Admin Edit form omits `seats` so editing an event title or price never overwrites seats recently booked by customers. Seat capacity increases go through `POST /api/events/:id/add-seats`.
5. **Frontend Dependency Audit Tradeoff**: `npm audit --omit=dev` reports **0 production vulnerabilities**. Dev-only advisories in `vite@5.4.21` / `vitest@2.1.9` / `esbuild` require breaking major upgrades (`vite@8`, `vitest@5`), so the existing Tailwind 3 + Vite 5 stack is preserved for stability while keeping production runtime clean.

---

## Application Screenshots

| Login & Registration | Customer Events & Price Preview |
| --- | --- |
| ![Login Screen](docs/screenshots/01-login-screen.png) | ![Customer Events](docs/screenshots/02-customer-events.png) |

| Booking Confirmation Modal | My Bookings & Cancellation |
| --- | --- |
| ![Booking Confirmation](docs/screenshots/03-booking-confirmation.png) | ![My Bookings](docs/screenshots/04-my-bookings.png) |

| Admin Dashboard | Mobile Responsive (390x844) |
| --- | --- |
| ![Admin Dashboard](docs/screenshots/05-admin-dashboard.png) | ![Mobile Responsive](docs/screenshots/06-mobile-responsive.png) |

---

## Known Limitations

- Single-node SQLite persistence (`tickets.db`): requires a persistent disk volume if deployed (not suitable for ephemeral serverless filesystems).
- Password reset / email verification and rate-limiting on `/api/auth/login` are outside the assessment scope.
- Admin promotion is performed locally via `backend/make_admin.py` rather than an unauthenticated admin-signup endpoint for security.

---

## My AI Usage

- **Claude's contribution**: Generated the initial full-stack starter implementation (`backend/`, `frontend/`), initial Pytest suite, initial Vitest rule tests, and starter documentation. All original Claude commits and `Co-authored-by: Claude <AI@users.noreply.github.com>` trailers are preserved in Git history.
- **ChatGPT's contribution**: Reviewed starter approaches, chose the single clean base, added regression tests for missing JWT claims (`sub`, `exp`) and concurrent booking/cancellation invariants, fixed JWT validation, and added GitHub Actions CI (`Co-authored-by: ChatGPT <AI@users.noreply.github.com>`).
- **Antigravity (Gemini)'s contribution**:
  - Audited the repository, set up the Windows Python `.venv` and `npm ci` environment, and re-verified the baseline.
  - Followed Red-Green-Refactor TDD to harden backend transaction boundaries (`BEGIN IMMEDIATE` via `tx()`), email case-normalization, blank-input validation, `PUT` seat preservation, `include_past` admin filter, and `booking_count` reporting — reaching 32 passing backend tests and 100% statement coverage.
  - Built the **EventSphere** frontend UI/UX with password visibility toggle, accessible booking/cancellation/delete confirmation modals, live booking price preview, Admin Dashboard summaries & management table, loading/empty/error states, and React Testing Library component tests (11 passing Vitest tests + clean Vite build).
  - Fixed a relative `DB_PATH` resolution bug in `backend/make_admin.py` and a Tailwind v3 `backdrop-blur-xs` class issue discovered during live browser verification.
  - Executed live headless Chrome E2E verification across desktop and mobile viewports, verified SQLite persistence across backend restart, captured real screenshots, and updated documentation (`Co-authored-by: Gemini <AI@users.noreply.github.com>`).
- **Tasks performed with AI**: Codebase & security audit, Red-Green-Refactor test authoring, SQLite transaction hardening, UI/UX redesign, live browser E2E verification, and technical documentation.
- **Limitations & mistakes identified**:
  - Initially `bookings.py` checked `starts_at` outside the SQLite write transaction; caught during transaction-boundary review and fixed with `BEGIN IMMEDIATE`.
  - `make_admin.py` resolved relative `DB_PATH` against the current working directory instead of `backend/`, which caused a `no such table: users` error when invoked from the repository root during E2E testing; fixed to resolve relative paths from `backend/`.
  - Headless browser check caught `.local` email rejection by `email-validator` and a Tailwind v3 `backdrop-blur-xs` class that needed `backdrop-blur-sm`.
- **My personal review and contributions**:
  > **[TO BE COMPLETED BY CANDIDATE IN YOUR OWN WORDS BEFORE SUBMISSION]**
  > Describe what you personally reviewed, tested, verified in the browser, and learned from the architecture, TDD workflow, and code changes. Do not claim work you did not perform.
- **Original AI conversation records**: See [`prompts/README.md`](prompts/README.md) for instructions on adding the unedited original chat exports or share links for Claude, ChatGPT, and Antigravity inside `prompts/`.
