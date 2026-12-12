# Sample data

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

`npm run seed` fills the local database file with realistic sample data, so every screen looks alive. It never touches Supabase. A new database gets it automatically when the app first starts, Supabase's included, so the live app starts with the sample data; after that it's never reloaded there. Its dates are worked out from the day it's seeded (or from `-- --today YYYY-MM-DD`), so the data always looks current:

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
- **Who added it:** the three made-up teammates, Priya Shah, Tom Ellis and Ana Costa, share the records between them, so "Added by" shows all three. Some records were last changed by someone other than the person who added them. On Supabase the teammates are names only: they have no Supabase account and can't sign in.

`npm run seed -- --large` loads the performance data instead: about 5,000 contacts, 2,000 deals and 20,000 activities.
