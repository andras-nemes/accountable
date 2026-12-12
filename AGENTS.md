# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. A short summary of what Accountable is today, the whole product, with an index of the area files in `docs/specs/`. Then read only the area files the current change touches. Together they're the authority
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in all code you write
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built)

Only read the current change's folder, the one for the branch you're on. The other folders are history, and the spec already describes what they built.

When a change alters how Accountable behaves, update the spec in the same change so it still describes the whole product: every area file in `docs/specs/` the change affects, and `docs/spec.md` too when its summary or index no longer fits (a new area file goes in the index). That includes how it looks, and anything decided while building it. Write such a decision in the spec first, then note it in `docs/STATUS.md` as "now in the spec": a decision written only in STATUS.md has been missed in three reviews in a row. The same goes for a decision about how it runs, such as an address a command listens on

Update `docs/STATUS.md` when you finish a piece of work. Give each figure, such as a test count or a time, in one place only (the counts are under "Tests"), so a copy elsewhere can't go stale

## Commands

- `npm run dev`: starts the backend and frontend and prints the address to open. It signs in locally as made-up teammates (no password) on the local SQLite file, offline, and never touches Supabase
- `npm start`: builds the frontend and runs the app the way Render does, signed in with Supabase and with its data in Supabase's Postgres, reading the three settings from `.env`. Its migrations change the real database
- `npm test`: runs every test, all three suites in turn, even if one fails: backend unit and API tests (pytest, `backend/tests/`), frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`) and end-to-end tests (Playwright with the installed Chrome, `e2e/`). Backend or frontend unit test coverage under 80% fails its suite. Prints a PASS/FAIL summary and exits with 1 if any test failed. The end-to-end tests start their own servers and database, so nothing needs to be running and `data/accountable.db` is never touched
- `npm run check`: every check, each in turn even if one fails, then a PASS/FAIL summary; exits with 1 if any failed. Prettier and ESLint for the frontend (recommended TypeScript, React Hooks and accessibility rules), ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc for the frontend and ty for the backend, gitleaks across every commit on every branch and the working folder (only the git-ignored `.env` and installed packages are allowed, in `.gitleaks.toml`), and `npm test`. gitleaks must be installed: `winget install Gitleaks.Gitleaks` or `brew install gitleaks`
- `npm run check:quick`: the same without the end-to-end tests
- `npm run format`: fixes the formatting (Prettier, ruff format, and ruff's import order)
- Run `npm run check` before calling a piece of work done, and fix what it finds until it passes. Don't loosen a rule, a limit or the coverage target to make it pass: if a rule doesn't suit the project, ask first
- `npm run seed`: resets the local data file to the sample data, never Supabase's (`-- --large` for the performance data, `-- --today YYYY-MM-DD` to date it from another day)
- `npm run screenshots`: takes the product owner's screenshots again, into `docs/walkthrough/` and `docs/changes/dark-mode/`. Run it, and commit them, only when a change alters how a screen looks. `npm test` takes them into the git-ignored `test-results/` instead
- **Stopping the app on Windows:** stopping `npm run dev` or `npm start` from a tool (rather than Ctrl+C in its window) leaves its servers running. Afterwards, stop whatever is still listening on its ports (5173 and 8000 by default), after checking it's this project's own uvicorn or vite

## Hooks

- **Git pre-commit (lefthook, `lefthook.yml`):** formats the staged files and adds the fixes to the commit, then runs ESLint, ruff check, tsc, ty and gitleaks on the staged changes. No tests, so it takes about 15 seconds. `npm install` installs it
- **Claude Code, when a turn ends (`.claude/hooks/check-on-stop.mjs`):** runs `npm run check:quick`. If it fails, the turn doesn't end: what failed comes back to fix. It blocks once, then lets the turn end, so it can't loop
- **Claude Code, before a tool runs (`.claude/hooks/protect-env.mjs`):** refuses any edit to a `.env` file, and any shell command that names `.env`. The person who owns the secrets changes `.env` themselves
- **Claude Code, reviewer subagent's shell (`.claude/hooks/reviewer-read-only.mjs`, in `.claude/agents/reviewer.md`):** lets the reviewer run only shell commands that read, such as `git diff`, `git log`, `git show` and `grep`
- **CI (`.github/workflows/ci.yml`):** on every push to any branch, one job, `check`: gitleaks across every commit and the working folder first, then Node, uv and `npm run check:quick`. It leaves out the end-to-end tests, so `npm run check` on your computer is the only run of them: run it before each merge

## Subagents

In `.claude/agents/`, loaded when Claude Code starts. After editing one, restart Claude Code before using it, or say in the prompt what changed: a running session keeps the version it started with

- **reviewer:** reviews a branch's changes, or a commit, against `docs/REVIEW.md` and reports its findings by severity. It only reads. Runs on Sonnet
- **ui-check:** checks the running app's pages in the browser with the Playwright MCP server, against the brand skill and the spec, and saves its screenshots in `.playwright-mcp/`. It doesn't change any code. Runs on Sonnet. Start the app first with `npm run dev`
