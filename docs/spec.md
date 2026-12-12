# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves, how it looks and how it's built. It's the authority on the product. This file is the summary and the index; the detail is in one file per area in `docs/specs/`, listed below. Each change in `docs/changes/` updates this summary and the area files it affects, so together they always describe the whole product. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/`).

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small sales team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. Everyone signs in and works on the same organizations, contacts and deals. It feels sharp, modern and professional, and is a pleasure to use.

## Users and scope

- A small sales team uses Accountable every day, in the browser, at its web address. Each person signs in with their email and password. Everyone can see and do everything: there are no roles.
- People are added in Supabase's dashboard. There's no sign-up page.
- The product owner reviews changes by eye and decides when they're done.
- Two other systems are involved: Supabase holds the database and the sign-in, and Render runs the app on the web.

### Constraints

- The team uses it at its onrender.com address, which needs an internet connection.
- For development, it runs locally with one documented command (`npm run dev`) that works on Mac, Linux and Windows. That needs no internet connection: it uses a local database file with the sample data and made-up teammates, and never touches Supabase.
- One documented command (`npm start`) builds the app and runs it on this computer the way Render runs it, against Supabase.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One documented command (`npm run seed`) resets the local data to the sample data. It never touches Supabase.
- It works in current versions of Google Chrome and Microsoft Edge.
- It stays fast with up to about 5,000 contacts and 2,000 deals, plus their activities. The targets are under Performance in `docs/specs/architecture.md`.

### Not in Accountable yet

Roles and permissions; signing up, signing in with Google or a magic link, or resetting a password in Accountable; a full history of who changed what (only who added each record and who last changed it is kept); moving data from the local database file to Supabase; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Screens

The app is one page with five sections in the main navigation: Dashboard, Organizations, Contacts, Deals and Pipeline. Each section and each record has its own address, so refresh, back and forward work. The dashboard is the home page. A record address that isn't an id, such as `/deals/abc`, shows "Not found".

Signed out, every address shows the sign-in screen. Signed in, every page's header has the search across organizations, contacts and deals, and a menu under your initials with the theme (light, dark or system) and signing out.

## Index

Read this summary first, then only the area files a change touches.

| Area file | What it covers |
|---|---|
| [`docs/specs/accounts.md`](specs/accounts.md) | Signing in and out, people and their names, who added and last changed each record, the user menu, and signing in locally for development and the tests |
| [`docs/specs/records.md`](specs/records.md) | The four kinds of record and their fields, stage changes, and the rules: saving, deleting, what happens when a deal changes stage, late deals and overdue follow-ups |
| [`docs/specs/tables-and-pages.md`](specs/tables-and-pages.md) | The Organizations, Contacts and Deals tables, the record pages, and timelines and activities |
| [`docs/specs/pipeline.md`](specs/pipeline.md) | The pipeline board: columns, cards, moving and adding deals, and its layout |
| [`docs/specs/dashboard.md`](specs/dashboard.md) | The dashboard's figures and charts, follow-ups, recent activity, and its layout |
| [`docs/specs/sample-data.md`](specs/sample-data.md) | The sample data `npm run seed` loads, and the large performance data |
| [`docs/specs/look-and-feel.md`](specs/look-and-feel.md) | Brand, dark mode, the theme (light, dark or system), the frame of the layout, the sign-in screen, words, formats, accessibility, loading and errors |
| [`docs/specs/architecture.md`](specs/architecture.md) | Architecture, where it runs (locally, with `npm start` and on Render), settings, libraries, the database and its migrations, the API and the performance targets |
| [`docs/specs/tests.md`](specs/tests.md) | What each test suite covers, and the check by hand before a change is done |
