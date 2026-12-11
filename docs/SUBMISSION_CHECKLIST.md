# Submission Checklist

- [x] Read the original Incubyte assessment and review every endpoint and business rule.
- [x] Confirm repository is fresh; preserve all 19 existing commits and AI co-author trailers.
- [x] Run backend and frontend from a fresh local environment (`.venv` + `npm ci`); verify SQLite persistence across backend restart.
- [x] Verify customer registration/login, protected routes, and admin-only create/update/delete/add-seats.
- [x] Verify all search filter fields (`name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price`).
- [x] Verify unique event codes, ticket quantity validation, sold-out/past event rules, purchase-time pricing, ownership, cancellation, seat restoration, and `BEGIN IMMEDIATE` transaction boundaries.
- [x] Review design decisions (whole-rupee `StrictInt` pricing, booking history preservation on delete, safe `seats` preservation on edit) and improve using TDD.
- [x] Upgrade frontend to EventSphere UI/UX with loading/error/empty states, confirmation modals, password visibility toggle, Admin Dashboard, and React component tests.
- [x] Run all backend tests (32 passed, 100% coverage), frontend tests (11 passed), and production build; record real output in `TEST_REPORT.txt`.
- [x] Capture real application screenshots in `docs/screenshots/` and link them in `README.md`.
- [x] Polish `README.md`, add `docs/ARCHITECTURE.md`, and clean up `prompts/README.md` instructions.
- [ ] Complete your personal review and reflection answers under `## My AI Usage` in `README.md`.
- [ ] Add complete original AI conversation exports or share links for Claude, ChatGPT, and Antigravity inside `prompts/`.
- [ ] Run a final `git status` check, push to your fresh public GitHub repository (`incubyte-event-ticket-booking-system`), verify CI passes, and submit before **December 13, 2026, 10:00 PM IST**.
