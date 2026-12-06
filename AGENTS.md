# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. What Accountable is and how it behaves today, the whole product. It's the authority
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in all code you write
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built)

Only read the current change's folder, the one for the branch you're on. The other folders are history, and `docs/spec.md` already describes what they built.

When a change alters how Accountable behaves, update `docs/spec.md` in the same change so it still describes the whole product

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm run dev`: starts the backend and frontend and prints the address to open
- `npm test`: runs every test, all three suites in turn, even if one fails: backend unit and API tests (pytest, `backend/tests/`), frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`) and end-to-end tests (Playwright with the installed Chrome, `e2e/`). Prints a PASS/FAIL summary and exits with 1 if any test failed. The end-to-end tests start their own servers and database, so nothing needs to be running and `data/accountable.db` is never touched
- Run `npm test` before calling a piece of work done, and fix failures until it passes
- `npm run seed`: resets the data to the sample data (`-- --large` for the performance data, `-- --today YYYY-MM-DD` to date it from another day)
