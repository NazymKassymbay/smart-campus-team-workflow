# AGENTS.md — context for AI assistants (team repository, Practice #13)

## Project
Smart Campus Room Availability Checker. Static web page (Vite) + pure JavaScript rules.
Fictional data only, fixed current time 09:00 (540 minutes after midnight).
User story: As a student, I want to find a room that fits my group and equipment needs
and check whether it is free, so that I can choose a valid booking time.

## Historical map (Practice #09 baseline, kept for context — see README for current files)
- index.html — layout, styles, one hard-coded room ("Room 204"), blocked checkbox
- src/main.js — UI wiring, fixed clock NOW, the single fictional booking list
- src/availability.js — pure availability rules + reason messages (AC1–AC5)
- src/booking.js — HH:MM -> minutes; re-exports availability rules
- src/booking.test.js — 37 Vitest tests for AC1–AC5 (Practices #07–#09)

## Acceptance criteria to PRESERVE
- AC1: reject start >= end, times outside the day, and start <= now.
- AC2: reject durations longer than 120 minutes (exactly 120 is allowed).
- AC3: reject a blocked room.
- AC4: reject overlaps; bookings that only touch at an endpoint are allowed (half-open [start, end)).
- AC5: never mutate booking data.
- AC6: clear, responsive feedback on desktop and mobile.

## NEW requirements (room selection)
- Catalog of at least 4 fictional rooms; each has id, name, capacity, equipment list, blocked status, own bookings.
- F1: capacity >= requested attendees.  F2: room has ALL selected equipment.
- F3: a blocked room is never reported as available.  F4: clear empty state when nothing matches.
- F5: changing the selected room refreshes the availability result; the check uses ONLY that room's bookings.

## Constraints
- No login, payments, live APIs, database or booking creation.
- Small, reviewable steps; no full rewrite; no UI framework.
- Do not weaken or delete existing assertions in src/booking.test.js.
- New dependencies: dev-only and justified (jsdom is allowed for the UI behaviour test).

## Commands
- Install: npm install
- Run page: npm run dev  (http://localhost:5173)
- Run tests: npx vitest run --reporter=verbose

## Expected output from the assistant
Changed files, rationale, test evidence; risks with file/function references.

## Practice #11 — optional "Explain availability" (LLM-enabled feature)
User story: As a student, I want a short explanation of room availability so I understand the decision.
- The deterministic checker (src/domain/availability.js) is the ONLY source of truth. The LLM never decides
  availability and never changes bookings.
- Flow: input -> validateExplainRequest -> checkRoomAvailability -> { roomLabel, start, end, isAvailable, reasonCode }
  -> server-side adapter (server/adapters.js) -> validateExplanation -> UI. Any failure -> fallbackExplanation.
- Default adapter is the clearly labelled MOCK (LLM_MODE=mock). A real model is optional, server-side only,
  enabled with LLM_MODE=anthropic + ANTHROPIC_API_KEY in the server environment. Never put keys in src/ or the browser.
- Explain-feature acceptance criteria:
  - E-AC1: existing availability and overlap rules remain unchanged.
  - E-AC2: the explanation agrees with the deterministic result; no invented booking details.
  - E-AC3: empty, malformed or overly long input is rejected.
  - E-AC4: API timeout, error or unavailable key produces a safe fallback.
  - E-AC5: a user can distinguish the generated explanation from the confirmed booking status.
- Commands: npm run lint · npx vitest run · npm run build · LLM_MODE=mock-timeout|mock-error|mock-invalid npm run dev

## Practice #13 rules for AI assistants and background agents
- Work only on a feature branch; never push to or merge into `main`.
- Never read, print or commit secrets (`.env`, API keys). Use fictional data only.
- Do not change booking decisions (`src/domain/availability.js`) or the fictional bookings (`src/data/rooms.js`).
- Return a diff, the test command and its full output, and a pull-request description.
- A human team member reviews and approves every pull request before merge. No deployment.
