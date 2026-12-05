# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built and tested. The intent says what we're building and why. This document says exactly how it behaves and how it looks. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/`).

## Decisions

These were open questions. On December 5, 2026 the product owner accepted the suggested answer to each, and the rest of this spec follows them.

1. **Which months the dashboard covers.** The intent asks for deals won and revenue won month by month, but not over what period. *Decided:* the last 12 months, including the current month, so the charts never look empty in January. The current month is marked as "so far".
2. **What "value reaching each stage" means for the funnel.** *Decided:* for deals created in the last 12 months, a deal counts towards every stage up to the furthest stage it has reached, by its stage history. A deal created straight into Proposal counts towards New and Qualified too. A lost deal counts up to the stage it reached before it was lost. Won is the value of the deals won.
3. **Won and Lost columns on a big pipeline.** With 2,000 deals, most will be won or lost, and a column of 1,500 cards is no use. *Decided:* the Won and Lost columns show the 50 deals closed most recently, then "and 312 more in Deals". The column's totals still count every deal in that stage. Open stages always show every deal.
4. **Where a moved or new card goes.** Dragging puts a card where it's dropped. A card moved with the keyboard menu, or added in a column, has no drop point. *Decided:* it goes to the top of the column.
5. **What "coming up" means for follow-ups.** *Decided:* the dashboard lists every overdue follow-up and every one due in the next 7 days, soonest first.
6. **A contact's timeline and their deals.** The intent says an activity logged on a deal also shows in its main contact's timeline. *Decided:* this is worked out when the timeline is shown, not copied. If a deal's main contact changes, its activities move to the new contact's timeline. Stage changes of the contact's deals show in their timeline too.
7. **Stage-change entries.** *Decided:* they're made by Accountable, can't be edited or deleted on their own, and are deleted with their deal. They're never follow-ups.
8. **Amounts.** *Decided:* deal values are whole US dollars from $0 to $100,000,000, with no cents. Expected revenue is rounded to the dollar when it's shown.
9. **Win rate.** The intent doesn't ask for it, but two of the mockups show it. *Decided:* keep it, as won ÷ (won + lost) for deals closed in the last 12 months.
10. **How the performance target is tested.** *Decided:* `npm run seed -- --large` loads about 5,000 contacts, 2,000 deals and 20,000 activities. Plain `npm run seed` loads the normal sample data. The end-to-end tests check response times against the large data.

## Users and scope

- One salesperson on their own computer, every day. No sign-in.
- The product owner reviews the finished MVP by eye and signs it off.
- Not in the MVP: sign-in or several users, dark mode, phone layouts, AI, email or calendar integrations, other currencies, reports beyond the dashboard, tags or custom fields, changing the stages, import or export.

## Records

All four kinds of record have an id, a created time and an updated time, which Accountable keeps. Required fields are marked ★.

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
| Value ★ | Whole US dollars, 0 to 100,000,000 |
| Probability ★ | Whole number 0–100. Starts at the stage's usual value |
| Close date | Optional. The expected close date while open, the actual one once won or lost |
| Position | Its place in its pipeline column. Kept by Accountable |

The usual probability of each stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.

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

Made by Accountable whenever a deal's stage changes, including when a deal is created. It stores the deal, the stage it came from (empty when created), the stage it went to, and when. Timelines show it as "Moved from Proposal to Negotiation". The deal's creation doesn't show in timelines, but the funnel uses it.

## Rules

### Saving

- A form can't be saved while a required field is empty or a value is invalid. Each problem shows under its field in plain words, such as "Enter a name" or "Enter a valid email address", and the first one gets the focus.
- The backend checks the same rules and returns the field and message for each problem, so the form shows them the same way.

### Deleting

Deleting always asks first. The question names the record and says what happens to the records linked to it:

- **An organization:** "Its 4 contacts and 3 deals will be kept, with no organization."
- **A contact:** "Their 12 activities will be deleted. Their 2 deals will be kept, with no main contact."
- **A deal:** "Its 8 activities and stage history will be deleted."

An activity on both a contact and a deal is deleted when either of them is.

### When a deal changes stage

This applies whether the deal is dragged on the pipeline, moved with the keyboard, or edited in its form:

1. Its probability becomes the new stage's usual value. A probability typed by hand stays until the stage changes again.
2. If the new stage is Won or Lost, the close date becomes today, by the browser's date. It can be edited afterwards.
3. If the new stage is Won and the deal has a main contact, the contact's status becomes Customer.
4. If the deal moves back out of Won or Lost, its close date stays as it was and its contact stays a customer.
5. A stage change is recorded, and it appears in the deal's timeline, its main contact's timeline and the dashboard's recent activity.

In the deal form, choosing a new stage fills in its usual probability and, for Won or Lost, today's close date. Either can be changed before saving.

### Late deals and overdue follow-ups

- A deal is **late** when it's still open (not Won or Lost) and its close date is before today.
- A follow-up is **overdue** when it isn't done and its date is before today. It's **due today** on its date.
- "Today" is the browser's local date. The frontend sends it to the backend with each request that needs it, so the backend never guesses a time zone.

## Screens

The app is one page with five sections in the main navigation: Dashboard, Organizations, Contacts, Deals and Pipeline. Each section and each record has its own address, so refresh, back and forward work. The dashboard is the home page.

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
- Each activity shows its type, description, when it happened, and the record it's on if that isn't the current page. When it has a follow-up, it shows the date, whether it's overdue, and a checkbox to mark it done.
- Activities can be edited and deleted from the timeline.
- Log activity opens a short form: type, description, when (defaulting to now) and an optional follow-up date. It's linked to the record the form was opened from. When it's opened from the dashboard, the form asks for the contact or deal too.

### Pipeline

- One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **Above the board:** the number of open deals, their total value, and their expected revenue (each deal's value × probability, added up).
- **On each column:** its stage name and colour, the number of deals, the total value, and the expected revenue. Won and Lost show only their total, which isn't counted in the open figures.
- **On each card:** the deal's name, organization and main contact, its value, its probability, and its close date. A late card stands out with a Raspberry "Late" label and the date it was due.
- **Moving a card:** dragging it to another column changes its stage, following the rules above. Dragging it within a column changes its place, and it stays exactly where it was dropped, after a refresh too.
- **Updating:** the board's and the columns' figures change as soon as the card is dropped. If the save fails, the card goes back and a message says why.
- **Keyboard:** each card is focusable and has a "Move to stage" menu (Enter or the menu key). The menu lists the stages with their usual probability. With the drag library's keyboard support, Space picks a card up, the arrow keys move it and Space drops it.
- **Adding a deal:** each column has an "Add deal" button. It opens a short form for name and value, with an optional organization and contact, and the deal starts at that column's stage and probability.
- **Opening a deal:** a click on a card, or Enter on it, opens the deal's page.

### Dashboard

All figures come from the data as it is now. Coming back to the dashboard after a change shows the change.

1. **Headline figures:**
   - Revenue won in the last 12 months, with the number of deals won.
   - Open pipeline value, with the number of open deals and how many are late.
   - Expected revenue from open deals.
   - Follow-ups to do, with how many are overdue and due today.
2. **Revenue won by month (line chart):** the total value of deals won, by the month of their close date, over the last 12 months. The current month is marked as "so far".
3. **Deals won by month (bar chart):** the number of deals won, over the same months.
4. **Open pipeline by stage:** the total value and expected revenue of each open stage, shown so the stages can be compared at a glance.
5. **Sales funnel:** the value reaching each stage from New to Won, as defined in decision 2, with the share of the New value that reaches each stage.
6. **Follow-ups:** overdue ones first, then those due in the next 7 days. Each shows its description, its contact or deal (linked) and its date, and can be marked done here.
7. **Recent activity:** the 10 newest activities and stage changes across everything, each linked to its record.

Every chart has a text alternative: an accessible name that sums it up, and its figures available as a table for screen readers.

## Sample data

`npm run seed` fills the database with sample data. A new database gets it automatically when the app first starts. Its dates are worked out from the day it's seeded, so the data always looks current:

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

`npm run seed -- --large` loads the performance data described in decision 10.

## Look and feel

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
- **Primary button:**
  - In the page header, it's Midnight with white text, following the chosen mockup.
  - A form's main action is Sea Green with Midnight text.
  - Other buttons are white or `#F0F4F5` with Midnight text.
- **Light mode only**, for laptop and desktop screens 1280px wide and up.

### Words

Plain business English, short labels, no jargon and no exclamation marks:

- **Labels and buttons:** "Add deal", "Log activity", "Move to stage", "Mark as done".
- **Money:** always shown as US dollars with the $ sign.
- **Empty states:** they say what to do, such as "No activities yet. Log a call, email or note to start the timeline."

### Formats

- **Dates and numbers:** follow the browser's language and region, using `Intl.DateTimeFormat` and `Intl.NumberFormat`.
- **Amounts:** always US dollars, in the browser's number format. With a German browser, that's `12.500 $`.
- **Times:** saved in UTC and shown in the browser's local time.
- **Dates without a time:** the close date and follow-up date are saved as dates with no time zone.

### Accessibility

- Everything can be done with the keyboard, in a sensible tab order, with a visible focus ring (Cerulean, 3px).
- There's a "Skip to content" link.
- Dialogs hold the focus while they're open, close with Escape, and give the focus back to where it was.
- Every form field has a visible label, and its error is linked to it for screen readers.
- Text and controls meet WCAG 2.1 AA contrast.
- A card's late or overdue state is shown in words as well as colour.
- Charts have text alternatives, as above.

### Mockups

There are three mockups in `docs/mockups/`, each with an HTML file and a screenshot:

| Mockup | Layout | Dashboard | Pipeline example |
|---|---|---|---|
| 1, sidebar | Midnight sidebar | Number cards, then the charts in a grid | The keyboard "Move to stage" menu |
| 2, top bar | Top navigation bar | A large hero chart | A card being dragged to Won |
| 3, icon rail | Icon rail, denser layout | A Midnight pipeline panel at the top | A deal being added straight into a column |

### Chosen mockup: 3, icon rail

The product owner chose mockup 3 (`docs/mockups/mockup-3-rail.html` and its screenshot) on December 5, 2026. The build follows it.

**Layout:**

- A white icon rail on the left, with each section's icon and its full name underneath.
- A page header holding the page title and the short date, search, and the page's buttons.

**Dashboard, top to bottom:**

1. A Midnight panel with the open pipeline value, the expected revenue, the number of open deals and how many are late. Beside them, a block for each open stage showing its value and expected revenue, with a pair of bars comparing them.
2. Revenue won by month as a line chart, next to deals won by month as a bar chart. Each has a few figures above it:
   - Revenue: the last 12 months, this month so far, and the best month.
   - Deals: the deals won, the win rate, and the average deal.
3. The funnel as horizontal bars, follow-ups, and recent activity.

**Pipeline:**

- A Midnight bar at the top with the open value, the expected revenue, and a strip showing each stage's share of the open value.
- Each column shows its count, value, expected revenue, and a thin bar for its share of the open value.
- Cards are compact and show the value first.
- Late cards are tinted Raspberry and say how late they are.
- The Won and Lost columns are narrower.
- "Add deal" opens a short form at the top of the column.

**Where the build differs from the mockup:**

- **Rail labels:** the rail says "Organizations", not "Orgs". Short labels would give an accessible name that doesn't match the visible text, so the rail is made wide enough for the full names.
- **Follow-ups:** each follow-up on the dashboard has a checkbox to mark it done, which the mockup leaves out. The tabs (Overdue, Today, Next 7 days) stay, and Overdue is shown first when there are any.
- **Log activity:** this button in the dashboard header opens the activity form with a field to pick the contact or deal. From a record's page, that field is already filled in.
- **Buttons:** the page header's main button is Midnight with white text, as in the mockup. A form's own main button, such as Add or Save, is Sea Green with Midnight text.
- **Mockups 1 and 2:** ideas from them are borrowed only where this spec already asks for them. That includes the keyboard "Move to stage" menu from mockup 1.

## Design

### Architecture

- **Frontend:** React and TypeScript with Vite, in `frontend/`. It talks to the backend's JSON API only. In development, Vite passes `/api` requests on to the backend.
- **Backend:** FastAPI on Python 3.12, in `backend/`. It keeps the data in SQLite with SQLAlchemy Core, with no raw SQL.
- **Data:** the database file lives in a data folder that git ignores. The tests use a database of their own.
- **One command:** `npm run dev` starts both, and prints the address to open.

### Libraries

Popular, well-supported libraries are used rather than our own code. The plan confirms the versions.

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

### API

All under `/api`, in JSON. List endpoints take `q`, `sort`, `order`, `page` and `page_size`, and return the rows with the total count.

| Endpoints | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organizations. GET on one includes its contacts and deals |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Contacts. The list also takes `status` |
| `GET /contacts/{id}/timeline` | The contact's activities and stage changes, including their deals' |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deals. PATCH with a new stage applies the stage rules and takes `today` |
| `GET /deals/{id}/timeline` | The deal's activities and stage changes |
| `POST /deals/{id}/move` | Stage and position, with `today`, for the pipeline |
| `GET /pipeline?today=` | All open deals and the latest closed ones, by column, with each column's totals |
| `GET/POST /activities`, `PATCH/DELETE /activities/{id}` | Activities |
| `GET /dashboard?today=` | Every dashboard figure in one response |
| `GET /{kind}/{id}/delete-impact` | The counts for the delete question |

Errors come back with a clear message and, for problems with fields, the field each one belongs to.

### Errors and loading

- While data is loading, panels show quiet placeholders rather than spinners that jump around.
- If the backend can't be reached, a message says so ("Can't reach Accountable. Is it running?") with a Try again button.
- A failed save keeps the form open with what was typed.

### Performance

With the large data (about 5,000 contacts, 2,000 deals and 20,000 activities), on a normal laptop:

| Action | Target |
|---|---|
| A table page, search or sort | Back in under 300 ms |
| The dashboard | Back in under 500 ms |
| The pipeline | Loads in under 1 second |
| A drag | Looks instant, because the board updates before the save finishes |

## Tests

Each success criterion in `docs/intent.md` is covered by tests. `docs/plan.md` lists them.

- **Backend unit tests (pytest):**
  - The field checks.
  - The delete rules.
  - The stage rules: probability, close date, customer status, moving back, and the stage-change record.
  - Late and overdue.
  - Positions.
  - Each dashboard figure against data built for the test.
  - Search, sort and paging.
- **Frontend unit tests (Vitest):**
  - Money and date formatting in more than one locale.
  - Form checks.
  - The figures shown on the pipeline when a card moves.
- **End-to-end tests (Playwright with Chrome):**
  - The walkthrough of every section and action.
  - Changes still there after a refresh.
  - Keyboard-only use, including moving a deal between stages.
  - An automated contrast and accessibility check (axe) on each screen.
  - The response times above with the large data.
  - No errors in the browser's console.

Passing tests isn't the end. Before it's called done, someone uses the app end to end in Chrome, as success criterion 10 says, and the product owner signs it off.
