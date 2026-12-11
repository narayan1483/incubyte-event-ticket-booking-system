# Before submission

- [ ] Read the original Incubyte assessment and review every endpoint and business rule.
- [ ] Confirm repository is fresh; inspect the first commit date and AI co-author trailers. Do not rewrite history.
- [ ] Run backend and frontend from a fresh local environment; test SQLite persistence across restart.
- [ ] Verify customer registration/login; protected routes and admin-only create/update/delete/add seats.
- [ ] Verify all six search filter fields (name, venue, category, date range, price range).
- [ ] Verify unique code on create/update, invalid ticket quantities, sold-out and past events, price at booking time, ownership, cancellation and seat restoration.
- [ ] Review existing implementation decisions: whole-rupee pricing, deletion blocked for events with bookings, direct admin editing of available seats, and time-of-check boundary during concurrent admin changes. Improve where justified using tests first. Consider frontend loading/error states, accessibility, double-submit prevention and component tests.
- [ ] Run all tests and production build; replace the report with real final output and verify CI.
- [ ] Capture actual application screenshots, add README links.
- [ ] Personally review code and make meaningful changes you understand. Use genuine Red-Green-Refactor and AI co-authorship. Never invent commits or results.
- [ ] Add original complete AI histories or permitted public share links for every assessment session; complete your own AI reflection.
- [ ] Check git status, tracked files and history for secrets, personal info or generated files; inspect public links before publishing.
- [ ] Push a new public repository or create a verified Git bundle. Submit using the original email's form before 13 Dec 2026, 10 PM IST.
