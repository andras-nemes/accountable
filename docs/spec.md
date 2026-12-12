# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves, how it looks and how it's built. It's the authority on the product. This file is the summary and the index; the detail is in one file per area in `docs/specs/`, listed below. Each change in `docs/changes/` updates this summary and the area files it affects, so together they always describe the whole product. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/`).

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

## Users and scope

- One salesperson uses Accountable on their own computer every day. There's no sign-in. The rest of the sales team joins later.
- The product owner reviews changes by eye and decides when they're done.
- No other systems are involved.

### Constraints

- It runs locally with one documented command (`npm run dev`) that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One documented command (`npm run seed`) resets the data to the sample data.
- It works in current versions of Google Chrome and Microsoft Edge.
- It stays fast with up to about 5,000 contacts and 2,000 deals, plus their activities. The targets are under Performance in `docs/specs/architecture.md`.

### Not in Accountable yet

Sign-in, user accounts or several users sharing the same data; a record of who did what; making it available beyond the computer it runs on; following the device's own dark mode setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Screens

The app is one page with five sections in the main navigation: Dashboard, Organizations, Contacts, Deals and Pipeline. Each section and each record has its own address, so refresh, back and forward work. The dashboard is the home page. A record address that isn't an id, such as `/deals/abc`, shows "Not found".

## Index

Read this summary first, then only the area files a change touches.

| Area file | What it covers |
|---|---|
| [`docs/specs/records.md`](specs/records.md) | The four kinds of record and their fields, stage changes, and the rules: saving, deleting, what happens when a deal changes stage, late deals and overdue follow-ups |
| [`docs/specs/tables-and-pages.md`](specs/tables-and-pages.md) | The Organizations, Contacts and Deals tables, the record pages, and timelines and activities |
| [`docs/specs/pipeline.md`](specs/pipeline.md) | The pipeline board: columns, cards, moving and adding deals, and its layout |
| [`docs/specs/dashboard.md`](specs/dashboard.md) | The dashboard's figures and charts, follow-ups, recent activity, and its layout |
| [`docs/specs/sample-data.md`](specs/sample-data.md) | The sample data `npm run seed` loads, and the large performance data |
| [`docs/specs/look-and-feel.md`](specs/look-and-feel.md) | Brand, dark mode, the light and dark mode toggle, the frame of the layout, words, formats, accessibility, loading and errors |
| [`docs/specs/architecture.md`](specs/architecture.md) | Architecture, libraries, the database, the API and the performance targets |
| [`docs/specs/tests.md`](specs/tests.md) | What each test suite covers, and the check by hand before a change is done |
