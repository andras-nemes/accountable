# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves, how it looks and how it's built. It's the authority on the product. Each change in `docs/changes/` updates this document, so it always describes the whole product. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/`).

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
- It stays fast with up to about 5,000 contacts and 2,000 deals, plus their activities. The targets are under Performance.

### Not in Accountable yet

Sign-in, user accounts or several users sharing the same data; a record of who did what; making it available beyond the computer it runs on; following the device's own dark mode setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Records

There are four kinds of record, plus the stage changes Accountable keeps by itself:

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with its stage in the pipeline.
- **Activity:** a note, call or email with a contact or deal: something that happened, or with a follow-up date, something that needs to happen.

All four have an id, a created time and an updated time, which Accountable keeps. Required fields are marked ★. Everything else is optional.

### Organization

| Field | Rules |
|---|---|
| Name ★ | 1–200 characters, trimmed |
| Website | Optional. A valid http or https address. `example.com` is accepted and saved as `https://example.com` |
| Industry | Optional, free text up to 100 characters |
| Notes | Optional, up to 5,000 characters |

### Contact

| Field | Rules |
|---|---|
| Name ★ | 1–200 characters |
| Email | Optional, a valid email address |
| Phone | Optional, free text up to 50 characters |
| Job title | Optional, up to 100 characters |
| Organization | Optional, one organization |
| Status ★ | Lead, Qualified or Customer. New contacts start as Lead |

### Deal

| Field | Rules |
|---|---|
| Name ★ | 1–200 characters |
| Organization | Optional |
| Main contact | Optional, any contact |
| Stage ★ | New, Qualified, Proposal, Negotiation, Won or Lost |
| Value ★ | Whole US dollars, 0 to 100,000,000, with no cents. The field takes digits only, so "12,500" and "$12,500" are refused |
| Probability ★ | Whole number 0–100. Left out of a new deal, it's the stage's usual value. Sent blank, it's refused with "Enter a probability" |
| Close date | Optional. The expected close date while open, the actual one once won or lost |
| Position | Its place in its pipeline column. Kept by Accountable |

The usual probability of each stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.

Open stages are New, Qualified, Proposal and Negotiation. Won and Lost are closed.

### Activity

| Field | Rules |
|---|---|
| Type ★ | Note, Call or Email |
| Description ★ | 1–5,000 characters |
| When it happened ★ | Date and time. Defaults to now |
| Contact / Deal ★ | At least one of the two |
| Follow-up date | Optional |
| Done | Only when there's a follow-up date. Starts as not done |

### Stage change

Made by Accountable whenever a deal's stage changes, including when a deal is created. It stores the deal, the stage it came from (empty when created), the stage it went to, and when.

- Timelines and recent activity show it as "Moved from Proposal to Negotiation". The deal's creation doesn't show there, but the funnel uses it.
- It can't be edited or deleted on its own, and it's deleted with its deal.
- It's never a follow-up.

## Rules

### Saving

- A form can't be saved while a required field is empty or a value is invalid. Each problem shows under its field in plain words, such as "Enter a name" or "Enter a valid email address", and the first one gets the focus.
- The backend checks the same rules and returns the field and message for each problem, so the form shows them the same way.
- A failed save keeps the form open with what was typed.

### Deleting

Deleting always asks first. The question names the record and says what happens to the records linked to it:

- **An organization:** "Its 4 contacts and 3 deals will be kept, with no organization."
- **A contact:** "Their 12 activities will be deleted. Their 2 deals will be kept, with no main contact."
- **A deal:** "Its 8 activities and stage history will be deleted."

An activity on both a contact and a deal is deleted when either of them is.

### When a deal changes stage

This applies whether the deal is dragged on the pipeline, moved with the keyboard, or edited in its form:

1. Its probability becomes the new stage's usual value. A probability set by hand stays until the stage changes again.
2. If the new stage is Won or Lost, the close date becomes today. It can be edited afterwards.
3. If the new stage is Won and the deal has a main contact, the contact's status becomes Customer.
4. If the deal moves back out of Won or Lost, its close date stays as it was and its contact stays a customer.
5. A stage change is recorded, and it appears in the deal's timeline, its main contact's timeline and the dashboard's recent activity.

In the deal form, choosing a new stage fills in its usual probability and, for Won or Lost, today's close date. Either can be changed before saving.

A deal created or edited into Won or Lost with no close date gets today's. A close date that's given is kept.

### Late deals and overdue follow-ups

- A deal is **late** when it's still open and its close date is before today.
- A follow-up is **overdue** when it isn't done and its date is before today. It's **due today** on its date.
- "Today" is the browser's local date. The frontend sends it to the backend with each request that needs it, so the backend never guesses a time zone.

## Screens

The app is one page with five sections in the main navigation: Dashboard, Organizations, Contacts, Deals and Pipeline. Each section and each record has its own address, so refresh, back and forward work. The dashboard is the home page. A record address that isn't an id, such as `/deals/abc`, shows "Not found".

### Tables: Organizations, Contacts and Deals

Every table has:

- A search box that searches as you type, after a short pause.
- Sortable columns. Click a heading to sort and click it again to reverse the order. The heading shows the direction.
- Pages of 25 rows, with the number of results and previous and next buttons.
- An "Add" button, and Edit and Delete on each row. A click on the row, or Enter on a focused row, opens the record's page.
- Search, sort and paging done by the backend, so large lists stay fast.

| Table | Columns | Search looks in | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, industry, website | Name A–Z |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, job title, organization name | Name A–Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, contact name | Close date, soonest first |

The Contacts table also has a status filter: All, Lead, Qualified, Customer. Late deals in the Deals table show a Raspberry "Late" label next to the close date.

Adding and editing happen in a dialog over the table. Saving closes the dialog, and the change shows in the table straight away.

### Record pages

- **Organization:** its details, with Edit and Delete. Its contacts and its deals as short lists, each with an Add button that fills in this organization.
- **Contact:** their details and status, their organization as a link, their deals as a list, and their timeline. Buttons for Edit, Delete and Log activity.
- **Deal:** its details, its organization and main contact as links, its stage (which can be changed here too), its value, probability, close date and late label, and its timeline. Buttons for Edit, Delete and Log activity.

### Timelines and activities

- A timeline lists activities and stage changes, newest first by when they happened.
- A deal's timeline has its own activities and stage changes.
- A contact's timeline has their own activities, plus the activities and stage changes of the deals where they're the main contact. This is worked out when the timeline is shown, not copied, so if a deal's main contact changes, its activities move to the new contact's timeline.
- Each activity shows its type, description, when it happened, and the record it's on if that isn't the current page. When it has a follow-up, it shows the date, whether it's overdue, and a checkbox to mark it done.
- Activities can be edited and deleted from the timeline.
- Log activity opens a short form: type, description, when (defaulting to now) and an optional follow-up date. It's linked to the record the form was opened from. When it's opened from the dashboard, the form asks for the contact or deal too.

### Pipeline

- One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **Above the board:** the number of open deals, their total value, and their expected revenue (each deal's value × probability, added up).
- **On each column:** its stage name and colour, the number of deals, the total value, and the expected revenue. Won and Lost show only their total, which isn't counted in the open figures.
- **Which cards show:** open stages always show every deal. Won and Lost show the 50 deals that most recently changed stage into them, in their place in the column, then "and 312 more in Deals". The column's totals still count every deal in that stage.
- **On each card:** the deal's name, organization and main contact, its value, its probability, and its close date. A late card stands out with a Raspberry "Late" label and the date it was due.
- **Moving a card:** dragging it to another column changes its stage, following the rules above. Dragging it within a column changes its place. A card can be dropped anywhere in a column, and it stays exactly where it was dropped, after a refresh too. A card moved with the keyboard menu, or added in a column, has no drop point, so it goes to the top of the column.
- **Updating:** the board's and the columns' figures change as soon as the card is dropped. If the save fails, the card goes back and a message says why.
- **Keyboard:** each card is focusable and has a "Move to stage" menu (Enter or the menu key). The menu lists the stages with their usual probability. With the drag library's keyboard support, Space picks a card up, the arrow keys move it and Space drops it.
- **Adding a deal:** each column has an "Add deal" button. It opens a short form for name and value, with an optional organization and contact, and the deal starts at that column's stage and probability.
- **Opening a deal:** a click on a card, or Enter on it, opens the deal's page.

### Dashboard

The dashboard shows how sales are going at a glance. All figures come from the data as it is now. Coming back to the dashboard after a change shows the change.

"The last 12 months" always includes the current month, which is marked as "so far", so the charts never look empty in January.

1. **Headline figures:**
   - Revenue won in the last 12 months, with the number of deals won.
   - Open pipeline value, with the number of open deals and how many are late.
   - Expected revenue from open deals.
   - Follow-ups to do, with how many are overdue and due today.
2. **Revenue won by month (line chart):** the total value of deals won, by the month of their close date, over the last 12 months.
3. **Deals won by month (bar chart):** the number of deals won, over the same months.
4. **Win rate:** won ÷ (won + lost) for deals closed in the last 12 months.
5. **Open pipeline by stage:** the total value and expected revenue of each open stage, shown so the stages can be compared at a glance.
6. **Sales funnel:** the value reaching each stage from New to Won, with the share of the New value that reaches each stage. It covers deals created in the last 12 months. By its stage history, a deal counts towards every stage up to the furthest one it has reached: a deal created straight into Proposal counts towards New and Qualified too, and a lost deal counts up to the stage it reached before it was lost. Won is the value of the deals won.
7. **Follow-ups:** every overdue follow-up, then every one due in the next 7 days, soonest first. Each shows its description, its contact or deal (linked) and its date, and can be marked done here. Once done, it leaves the list.
8. **Recent activity:** the 10 newest activities and stage changes across everything, each linked to its record.

Every chart has a text alternative: an accessible name that sums it up, and its figures available as a table for screen readers.

## Sample data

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

## Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance.

### Brand

- **Fonts:**
  - Instrument Sans for headings, labels and text.
  - JetBrains Mono for money, counts, dates in tables and other figures.
  - Instrument Serif only as an occasional accent, such as a tagline.
  - The fonts are installed with the app (from the Fontsource packages), so Accountable needs no internet connection.
- **Surfaces:** page background `#F0F4F5`, with white panels and cards. Panels are rounded, 14–20px, with no outline, no border on one edge, and no line across the top of the page. Gradients are avoided.
- **Ink:**
  - Midnight `#073B4C` for text.
  - `#4E6B75` for secondary text.
  - Sea Mist `#CDD8DB` for text on Midnight surfaces.
- **Stage colours:**

  | Stage | Colour |
  |---|---|
  | New | Sea Green `#06D6A0` |
  | Qualified | Marigold `#FFC145` |
  | Proposal | Coral `#F78C6B` |
  | Negotiation | Cerulean `#118AB2` |
  | Won | Midnight `#073B4C` |
  | Lost | Grey `#9DB0B6` |

  Raspberry `#EF476F` is kept for late deals, overdue follow-ups and other alerts, and is never a stage.
- **Text on colour:** Midnight on Sea Green, Marigold and Coral. White on Cerulean, Raspberry and Midnight.
- **Small text in brand colours:** Sea Green, Marigold and the others are too bright for small text on white, so it uses darker shades:

  | Colour | Shade for small text |
  |---|---|
  | Sea Green | `#047A5C` |
  | Marigold | `#8C5E00` |
  | Coral | `#A8452A` |
  | Cerulean | `#0B6A8A` |
  | Raspberry | `#C21E4A` |

  Each meets 4.5:1 on white. Light tints of the same colours make the backgrounds for badges.
- **Buttons:**
  - The page header's main button is Midnight with white text.
  - A form's main action, such as Add or Save, is Sea Green with Midnight text.
  - Other buttons are white or `#F0F4F5` with Midnight text.
- **Screens:** laptop and desktop screens 1280px wide and up.

Everything above is light mode, the default.

### Dark mode

Dark mode uses the brand skill's dark surfaces and the same fonts, shapes and stage order. Each colour below meets the same contrast rules as light mode (WCAG 2.1 AA) on the surface it's used on.

- **Surfaces:** page background `#04232E`, with black (`#000000`) panels and cards. Panels keep their rounding, with no outline.
- **Ink:**
  - Sea Mist `#CDD8DB` for text (14.4:1 on black).
  - `#8FA5AC` for secondary text (8.2:1 on black, 6.3:1 on the page).
- **Small text in brand colours:** lighter shades, as the brand skill asks for dark surfaces. Each meets 4.5:1 on black, on the page background and on Midnight:

  | Colour | Shade on dark |
  |---|---|
  | Sea Green | `#06D6A0` |
  | Marigold | `#FFC145` |
  | Coral | `#F78C6B` |
  | Cerulean | `#3FB6DD` |
  | Raspberry | `#FF9DB4` |

  Badges use dark tints of the same colours, with their text in these shades at 4.5:1 or more.
- **What is Midnight in light mode:**
  - The dashboard's top panel and the pipeline's summary bar stay Midnight, which stands out from the dark page as a lifted panel, with Sea Mist text (8.3:1).
  - The page header's main button is Sea Mist with Midnight text (8.3:1).
  - Won is Sea Mist, and Lost is a dimmer grey, `#5F7A83`, so the two stay apart (3.1:1 between them, and at least 4.6:1 each on black). The other stage colours stay as they are. Won's bar in the funnel has Midnight text (8.3:1).
  - The revenue chart's line is Sea Mist, and its best-month label is Sea Mist with Midnight text. The charts' tooltips stay Midnight.
  - Messages (toasts) are Sea Mist with Midnight text. Error messages stay Raspberry with white text, as in light mode.
- **Raised surfaces:** shadows don't show on black, so dialogs, menus, the header search's results and a card being dragged have a faint Sea Mist outline instead, and the backdrop behind a dialog darkens the page.
- **Pipeline columns** are a shade lighter than the page, so the black cards stand out.
- **Everything follows the mode:** tables, forms, menus, dialogs and their backdrop, toasts and other messages, loading placeholders, late cards (tinted Raspberry), and the charts' lines, bars, labels and grid lines.
- **The focus ring** stays Cerulean, 3px (5.3:1 on black, 4.1:1 on the page).

### Light and dark mode

- A toggle at the foot of the icon rail, under the five sections, switches between the two modes. It's on every page, in the same place. Like the section links, it shows an icon with its name underneath: a moon and "Dark mode" in light mode, a sun and "Light mode" in dark mode. Its name says which mode it switches to.
- Light mode is the default.
- The choice is remembered in the browser (its local storage), so it's still there after a reload and after Accountable restarts. It's applied before the page draws, so dark mode never shows a flash of light mode first. Another browser starts in light mode.
- Accountable doesn't follow the device's own dark mode setting.

### Layout

The layout follows mockup 3, the icon rail (`docs/mockups/mockup-3-rail.html` and its screenshot), which the product owner chose on December 5, 2026. Mockups 1 and 2 are in the same folder; ideas from them are used only where this spec asks for them, such as the keyboard "Move to stage" menu from mockup 1.

**Frame:**

- A white icon rail on the left (black in dark mode), with each section's icon and its full name underneath. The rail says "Organizations", not the mockup's "Orgs", so the accessible name matches the visible text. The light and dark mode toggle sits at its foot.
- A page header holding the page title and the short date, search, and the page's buttons.

**Dashboard, top to bottom:**

1. A Midnight panel with the open pipeline value, the expected revenue, the number of open deals and how many are late. Beside them, a block for each open stage showing its value and expected revenue, with a pair of bars comparing them.
2. Revenue won by month as a line chart, next to deals won by month as a bar chart. Each has a few figures above it:
   - Revenue: the last 12 months, this month so far, and the best month.
   - Deals: the deals won, the win rate, and the average deal.
3. The funnel as horizontal bars, follow-ups, and recent activity.
   - Follow-ups have tabs (Overdue, Today, Next 7 days), with Overdue shown first when there are any, and a checkbox on each to mark it done.
   - A Log activity button in the dashboard header opens the activity form with a field to pick the contact or deal.

**Pipeline:**

- A Midnight bar at the top with the open value, the expected revenue, and a strip showing each stage's share of the open value.
- Each column shows its count, value, expected revenue, and a thin bar for its share of the open value.
- Cards are compact and show the value first.
- Late cards are tinted Raspberry and say how late they are.
- The Won and Lost columns are narrower.
- "Add deal" opens a short form at the top of the column.

### Words

Plain business English, short labels, no jargon and no exclamation marks:

- **Labels and buttons:** "Add deal", "Log activity", "Move to stage", "Mark as done".
- **Money:** always shown as US dollars with the $ sign.
- **Empty states:** they say what to do, such as "No activities yet. Log a call, email or note to start the timeline."

### Formats

- **Dates and numbers:** follow the browser's language and region, using `Intl.DateTimeFormat` and `Intl.NumberFormat`.
- **Amounts:** always US dollars, in the browser's number format. With a German browser, that's `12.500 $`. Expected revenue is rounded to the dollar.
- **Times:** saved in UTC and shown in the browser's local time.
- **Dates without a time:** the close date and follow-up date are saved as dates with no time zone.

### Accessibility

- Everything can be done with the keyboard, in a sensible tab order, with a visible focus ring (Cerulean, 3px). That includes moving a deal between stages without dragging.
- There's a "Skip to content" link.
- Dialogs hold the focus while they're open, close with Escape, and give the focus back to where it was.
- Every form field has a visible label, and its error is linked to it for screen readers.
- Text and controls meet WCAG 2.1 AA contrast, in light mode and in dark mode.
- The mode toggle is a button like any other: reachable with Tab, used with Enter or Space, and named after the mode it switches to.
- A card's late or overdue state is shown in words as well as colour.
- Charts have text alternatives, as above.

### Loading and errors

- While data is loading, panels show quiet placeholders rather than spinners that jump around.
- If the backend can't be reached, a message says so ("Can't reach Accountable. Is it running?") with a Try again button.

## Design

### Architecture

- **Frontend:** React and TypeScript with Vite, in `frontend/`. It talks to the backend's JSON API only. In development, Vite passes `/api` requests on to the backend.
- **Backend:** FastAPI on Python 3.12, in `backend/accountable/`. It keeps the data in SQLite with SQLAlchemy Core, with no raw SQL.
- **Data:** the database file lives in `data/`, which git ignores (`ACCOUNTABLE_DB`, default `data/accountable.db`). The tests use databases of their own.
- **One command:** `npm run dev` starts both, and prints the address to open.
- **Colours:** every colour is a token in one place, `frontend/src/styles/tokens.css`. Dark mode gives the same tokens their dark values under one selector on the page's root element, and the components and charts use only the tokens, with no colours of their own. The one exception is `index.html`, which repeats the dark page colour so the page is dark before the stylesheet loads; a test keeps it the same as the token. Light and dark mode need no extra library.

### Libraries

Popular, well-supported libraries are used rather than our own code. Their versions are in `package.json` and `pyproject.toml`.

| Need | Library |
|---|---|
| Routing | React Router |
| Fetching data and caching it | TanStack Query |
| Tables | TanStack Table, with sorting and paging done by the backend |
| Charts | Recharts |
| Drag and drop, with keyboard support | dnd-kit |
| Forms and checks | React Hook Form with Zod |
| Menus and dialogs that work with the keyboard | Radix UI |
| Fonts | Fontsource |
| Backend checks | Pydantic |

### Database

| Table | Holds |
|---|---|
| organizations | The organization fields |
| contacts | The contact fields, with an index on name and email and a foreign key to organizations, set to empty when the organization is deleted |
| deals | The deal fields, including position, with indexes on stage and position. Its foreign keys to organizations and contacts are set to empty when either is deleted |
| activities | The activity fields, with an optional contact and an optional deal, and a check that at least one is set. Indexes on follow-up date and done |
| stage_changes | The deal, the stage it came from, the stage it went to, and when |

Deletes follow the delete rules above, inside one transaction. Positions are numbers with gaps between them, so a card can be dropped between two others without renumbering the column.

There are no migrations yet: tables are made with `create_all`, which doesn't change existing ones, so a schema change needs `npm run seed`.

### API

All under `/api`, in JSON. List endpoints take `q`, `sort`, `order`, `page` and `page_size`, and return the rows with the total count.

Every endpoint whose answer depends on the date requires `today` (`YYYY-MM-DD`), and a request without it gets a 422. They are: the deals list, one organization, one contact or one deal, creating, editing or moving a deal, the pipeline and the dashboard.

| Endpoints | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organizations. GET on one includes its contacts and deals |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Contacts. The list also takes `status` |
| `GET /contacts/{id}/timeline` | The contact's activities and stage changes, including their deals' |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deals. PATCH with a new stage applies the stage rules |
| `GET /deals/{id}/timeline` | The deal's activities and stage changes |
| `POST /deals/{id}/move` | Stage and position, for the pipeline |
| `GET /pipeline` | All open deals and the latest closed ones, by column, with each column's totals |
| `GET/POST /activities`, `PATCH/DELETE /activities/{id}` | Activities |
| `GET /dashboard` | Every dashboard figure in one response |
| `GET /{kind}/{id}/delete-impact` | The counts for the delete question |

Errors come back as `{message, fields}`: a clear message and, for problems with fields, the field each one belongs to.

### Performance

With the large data (about 5,000 contacts, 2,000 deals and 20,000 activities), on a normal laptop:

| Action | Target |
|---|---|
| A table page, search or sort | Back in under 300 ms |
| The dashboard | Back in under 500 ms |
| The pipeline | Loads in under 1 second |
| A drag | Looks instant, because the board updates before the save finishes |

## Tests

`npm test` runs all three suites. Every behaviour in this spec is covered by at least one of them. Unit test coverage under 80%, for the backend or the frontend, fails `npm test`.

- **Backend unit and API tests (pytest, `backend/tests/`):**
  - The field checks.
  - The delete rules.
  - The stage rules: probability, close date, customer status, moving back, and the stage-change record.
  - Late and overdue.
  - Positions.
  - Each dashboard figure against data built for the test.
  - Search, sort and paging.
- **Frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`):**
  - Money and date formatting in more than one locale.
  - Form checks.
  - The figures shown on the pipeline when a card moves.
  - The mode toggle, and reading, applying and remembering the mode.
  - The contrast of every text colour on its surface, in light mode and in dark mode, read from `tokens.css`.
  - No colour anywhere in the frontend outside `tokens.css`.
- **End-to-end tests (Playwright with the installed Chrome, `e2e/`):**
  - A walkthrough of every section and action, saving a screenshot of each screen to `docs/walkthrough/`.
  - Changes still there after a refresh and after a restart.
  - Keyboard-only use, including moving a deal between stages.
  - The mode toggle: it switches every section to dark mode and back, and the choice is still there after a reload.
  - An automated contrast and accessibility check (axe) on each screen, in light mode and in dark mode.
  - Every section fitting a 1280px screen with the large data, in both modes, and long names, websites and emails wrapping so every column, button and date stays in view.
  - Every screen loading with the brand fonts with no internet connection.
  - The response times above with the large data.
  - No errors in the browser's console.

The field rules live in two places, `backend/accountable/schemas.py` and `frontend/src/lib/validation.ts`, and shared cases in `testdata/` keep them in step.

Passing tests is necessary but not enough. Before a change is called done, someone uses Accountable end to end in Chrome, checks each screen it touches by eye against this spec and the brand, with no errors in the console, and the product owner signs it off.
