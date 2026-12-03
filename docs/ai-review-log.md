# AI review log — PR "fix: clearer feedback for a booking longer than 120 minutes (#1)"

| Item | Value |
|------|-------|
| AI tool | Claude Code (desktop app) |
| Model | Claude Opus 5.5 (`claude-opus-5-5`) |
| Date | 2026-12-03 |
| Mode | **read-only**: the assistant got the PR diff and the test output; it did not edit, commit, push or comment on GitHub |
| Input | diff of `fix/duration-feedback` vs `main` (first commit of the PR, before the review update) |
| Verified by | Kassym Gulnaz (human reviewer) — every finding re-checked against the code or by running `npm test` |

Severity: **High** = wrong booking decision or data/secret leak · **Medium** = missing protection or test for a required behaviour ·
**Low** = readability / small risk · **Info** = no action needed.
Status: **Confirmed** = true, checked in code or by a test · **Unverified** = could be true, not proven yet · **Unsupported** = checked and not true.

## Prompt used (three reviewer roles)
> Review this pull-request diff in read-only mode. Act as three reviewers:
> (1) security — secrets, permissions, unsafe input/HTML; (2) performance — unnecessary work, regressions;
> (3) tests — missing cases, weak assertions. For each finding give file:line, severity and why.
> Do not suggest changes to booking decisions or fictional data.

## Findings

| ID | Role | File:line | Finding (AI claim) | Severity | Status | How it was verified / decision |
|----|------|-----------|--------------------|----------|--------|--------------------------------|
| AI-1 | Tests | `src/ui/duration-feedback.test.js` | No test checks what the **page** shows for 121 minutes; D1–D3 test functions only. | Medium | **Confirmed** | Read the test file: no jsdom/page test. Covered by Issue #2 → regression PR (test R9). |
| AI-2 | Tests / maintainability | `src/ui/render.js:65` | `decision.reason === REASONS.duration` couples the UI to the exact reason text; `reasonCodeOf()` already exists. | Low | **Confirmed** | Read `availability.js`: `reasonCodeOf` is the existing mapping. Raised as review comment 1; author changed it in the follow-up commit; 106/106 tests pass. |
| AI-3 | Security | `src/ui/render.js:50-57, 65-66` | The new message is written with `innerHTML` → possible XSS. | — | **Unsupported** | The message contains only integers (`end - start`, `MAX_DURATION`) and `formatRange()` output; times come from `toMinutes()`, which returns an integer or `NaN`, and `NaN` stops earlier with the "invalid" reason. No user text reaches the string. |
| AI-4 | Performance | `src/ui/render.js:50` | `durationFeedback()` runs on every room change and could slow the page. | — | **Unsupported** | It runs once per result, a few arithmetic operations and one string. Test run time is the same order (≈0.5 s for 103 vs 106 tests). |
| AI-5 | Security | `src/ui/render.js:66` (existing code, not in this diff) | `room.name` is also inserted with `innerHTML`; if room names ever came from users this would be unsafe. | Low | **Unverified** | Today names are constants in `src/data/rooms.js` (deep-frozen, fictional), so there is no input path. Not part of #1; noted as a possible future issue. |
| AI-6 | Tests | `src/ui/duration-feedback.test.js` D1 | D1 compares the full HTML string — any wording change breaks it. | Low | **Confirmed** | True by reading. Accepted on purpose: the wording *is* the feature of #1 (review comment 2, answered by the author). |
| AI-7 | Scope | `src/p12/rules.js:41` | The single-room page (`p12.html`) still uses another message for > 120 minutes. | Info | **Confirmed** | Read the file. Out of scope for #1 (review comment 3). |
| AI-8 | Security | whole diff | No secrets, tokens, `.env` or new dependencies in the diff. | Info | **Confirmed** | Read the diff; `git check-ignore .env` → ignored by `.gitignore`. |

## Summary
- 8 AI findings: 5 confirmed, 1 unverified, 2 unsupported.
- 1 finding led to a code change (AI-2), 1 is handled by a separate issue (AI-1 → #2).
- Two AI claims (AI-3 XSS, AI-4 performance) sounded plausible but were **wrong** after checking — this is why no AI claim is accepted without independent verification.
- Merge decision is made by the human reviewer, not by the AI.
