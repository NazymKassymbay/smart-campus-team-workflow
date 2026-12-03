# Background-agent task design — Issue #2 (Practice #13, Task 08)

This is a **hypothetical** task for an asynchronous background coding agent. In this practice the work for
Issue #2 was done by a human (Kassym Kuralay); the plan shows the limits we would give an agent doing the same job.

## Task given to the agent
> Add a regression test file for Issue #2 in the Smart Campus repository.
> Test durations 0, 120 and 121 minutes, re-test overlap, adjacent intervals and a blocked room,
> prove the fictional bookings stay unchanged, and check the page text for a 121-minute request.
> Use only the existing fictional data. Do not change production code or data.
> Work on branch `agent/issue-2-regression`. Return: the diff, the full output of `npm test`, and a
> pull-request description with a test table. Stop and report if any existing test fails.

## Boundaries
| Area | Allowed | Forbidden |
|------|---------|-----------|
| Files | create `src/duration-regression.test.js`; read any file in the repo | edit `src/domain/**`, `src/data/**`, `src/ui/**`, `index.html`, existing tests, `package.json`, `.gitignore`, CI settings |
| Commands | `npm ci`, `npm test`, `npx vitest run --reporter=verbose`, `npm run lint`, `git status/diff/add/commit` on its own branch, `git push` of that branch | `git push` to `main`, force-push, merging, deleting branches, `npm publish`, installing new packages |
| Runtime / sandbox | isolated cloud sandbox or container with a fresh clone, Node.js 18+, time limit 15 min | access to the developers' machines or other repositories |
| Network | package registry for `npm ci` only | any other outbound calls, the real LLM API (`LLM_MODE` stays `mock`) |
| Secrets | none are given; `.env` does not exist in the sandbox | reading, creating or printing keys/tokens; production credentials |
| Data | fictional catalog in `src/data/rooms.js` (read-only) | real names, real bookings, personal data |
| Deployment | — | any deployment or release |

## Required output
1. Branch `agent/issue-2-regression` with one focused commit: `test: regression tests for the 121-minute request (#2)`.
2. `git diff main...agent/issue-2-regression` showing only the new test file.
3. Full test log (`npx vitest run --reporter=verbose`) — all tests pass, count before vs after.
4. A pull request into `main` (draft), linked to #2, with a test table (expected vs observed) and risks.

## Human approval gate
1. A team member who did **not** write the task reviews the PR diff line by line against #2's acceptance criteria.
2. The reviewer runs `npm test` locally on the branch — the agent's log is not trusted on its own.
3. Checks: only the allowed file changed, no secrets, no weakened/removed assertions, fictional data only.
4. At least one human **Approve**; branch protection on `main` requires 1 approval and blocks direct pushes.
5. If any gate fails → **NO MERGE**: request changes or close the PR and write the blocker in the PR.

## Rollback
- Before merge: close the PR and delete `agent/issue-2-regression` — `main` is untouched.
- After merge: `git revert <merge-commit>` in a new PR (reviewed like any other change); never force-push `main`.
- If the agent touched a forbidden file or a secret appears: revoke the agent's token, stop its runs, rotate any exposed key, and record it in the issue.
