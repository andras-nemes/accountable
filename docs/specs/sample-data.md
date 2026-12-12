# Sample data

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

`npm run seed` fills the database with realistic sample data, so every screen looks alive. A new database gets it automatically when the app first starts. Its dates are worked out from the day it's seeded (or from `-- --today YYYY-MM-DD`), so the data always looks current:

- **Organizations:** about 12, across at least six industries.
- **Contacts:** about 40, covering all three statuses.
- **Deals:** about 35:
  - Open deals in every stage, with close dates spread over the next three months.
  - At least two open deals late.
  - Deals won and lost in each of the past 12 months, so both charts and the funnel have shape.
- **Activities:** about 100, of all three types, on contacts and on deals:
  - At least three follow-ups overdue.
  - One due today.
  - Several due in the next week.
  - Some done.
- **Stage history:** every deal has one that fits its current stage.

`npm run seed -- --large` loads the performance data instead: about 5,000 contacts, 2,000 deals and 20,000 activities.
