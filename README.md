# Event Ticket Booking System

A full-stack ticket booking assessment for the Incubyte Software Craftsperson Apprenticeship. Customers register, log in, discover upcoming events, book tickets and cancel eligible bookings. Administrators manage events and seat availability.

## Technology and architecture

- Backend: Python, FastAPI, SQLite (persistent file), PyJWT and scrypt password hashing.
- Frontend: React, HTML5, CSS3, Tailwind CSS and Vite.
- Tests: pytest, pytest-cov and Vitest; GitHub Actions workflow included.
- The frontend calls `/api` through the Vite development proxy. The backend validates tokens and roles independently, uses parameterized SQL and persists bookings in SQLite. Booking price is captured at purchase time. Seat decrement and booking insert share a transaction; cancellation restores seats only once.
- Prices currently use whole rupees. Event timestamps require a timezone and are stored in UTC. Events with booking records cannot be deleted, preserving history. These are implementation choices to review and explain.

## Folder structure

```text
backend/app/       API routes, authentication, database helpers
backend/tests/     API and business-rule tests
frontend/src/      React components, API client, UI rule tests
.github/workflows/ CI test and build workflow
docs/             reports, checklist and screenshots (pending)
prompts/           original AI history to be supplied by the candidate
```

## Local setup (Windows PowerShell)

Use Python 3.12 or 3.13, Node.js 22 and Git. Open the repository root, not separate backend and frontend workspaces.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci --prefix frontend
```

Terminal 1 (repository root):

```powershell
.\.venv\Scripts\python.exe backend/dev.py
```

Terminal 2 (repository root):

```powershell
npm run dev --prefix frontend -- --host 127.0.0.1
```

Open http://localhost:5173 (or the URL Vite prints), and API docs at http://127.0.0.1:8000/docs. The development server initializes `backend/tickets.db` automatically and generates an ephemeral JWT secret unless `JWT_SECRET` is configured. Restarting with a new secret invalidates old sessions. Never commit secrets or database contents.

Register an account in the UI. From the root, promote that account using the local admin command, then log out and log in again:

```powershell
.\.venv\Scripts\python.exe backend/make_admin.py your-demo-email@example.com
```

Use a separate customer account to verify access control. Create upcoming demo events through the admin UI. The admin command uses the default local database path. For a custom database, align the command and server paths first.

On macOS/Linux, use `.venv/bin/python` instead of the Windows venv executable. The original root npm scripts (`npm run setup`, `npm run dev`, `npm test`) are also available if `python` refers to the intended environment; install root dependencies for the combined dev script.

## API endpoints

| Method | Path | Access |
| --- | --- | --- |
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/events | Authenticated |
| GET | /api/events/search | Authenticated |
| POST | /api/events | Admin |
| PUT | /api/events/:id | Admin |
| DELETE | /api/events/:id | Admin |
| POST | /api/events/:id/add-seats | Admin |
| POST | /api/events/:id/book | Authenticated |
| GET | /api/bookings/me | Authenticated |
| POST | /api/bookings/:id/cancel | Booking owner |

## Tests

From the root on Windows:

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing
cd ..
npm test --prefix frontend
npm run build --prefix frontend
```

Independent backend result: **23 passed, 98% statement coverage** (Python 3.13). See [TEST_REPORT.txt](TEST_REPORT.txt). The supplied Claude report records two frontend rule tests passing; independent frontend verification is pending because npm dependencies were not available in the offline cache. CI configuration is added but has not been run on GitHub. Follow the [review checklist](docs/SUBMISSION_CHECKLIST.md) before submission.

## Screenshots

Pending actual browser execution. Capture real screenshots and add links here before submission. See [screenshots folder](docs/screenshots/README.md).

## My AI Usage

- Claude generated the supplied full-stack implementation, tests and initial documentation. Its original Git commits and co-author trailers are retained.
- ChatGPT previously generated a separate alternative starter, reviewed both approaches, and chose the latest Claude full-stack repository as the single base rather than merging incompatible implementations. The alternative starter is not copied into this repository. ChatGPT added regression tests for missing JWT claims, concurrent bookings/cancellation and authorization, fixed JWT validation, executed backend tests, added CI and updated documentation. New commits identify ChatGPT assistance.
- Antigravity usage: pending actual use; record the actual tool/model and changes after using it.
- Candidate reflection: **complete in your own words before submission**. Explain what you personally reviewed, changed and learned, and where AI helped or made mistakes. Do not claim work you did not perform.
- Add the original full chat exports or permitted public share links for every assessment-related AI session to `prompts/`. This includes Claude, ChatGPT and Antigravity, including earlier attempts. Do not summarize or fabricate chat logs. Only redact credentials, personal information and local paths as permitted by the assessment. Use actual AI co-author trailers in all relevant commits.

## Submission status

This is a reviewed AI-assisted working base, not a final submission. The candidate must complete browser verification, personal review and contributions, screenshots, AI records and reflection. Deployment is optional; no live deployment is claimed.
