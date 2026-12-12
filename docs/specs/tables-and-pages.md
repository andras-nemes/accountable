# Tables, record pages and timelines

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Tables: Organizations, Contacts and Deals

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

## Record pages

- **Organization:** its details, with Edit and Delete. Its contacts and its deals as short lists, each with an Add button that fills in this organization.
- **Contact:** their details and status, their organization as a link, their deals as a list, and their timeline. Buttons for Edit, Delete and Log activity.
- **Deal:** its details, its organization and main contact as links, its stage (which can be changed here too), its value, probability, close date and late label, and its timeline. Buttons for Edit, Delete and Log activity.

## Timelines and activities

- A timeline lists activities and stage changes, newest first by when they happened.
- A deal's timeline has its own activities and stage changes.
- A contact's timeline has their own activities, plus the activities and stage changes of the deals where they're the main contact. This is worked out when the timeline is shown, not copied, so if a deal's main contact changes, its activities move to the new contact's timeline.
- Each activity shows its type, description, when it happened, and the record it's on if that isn't the current page. When it has a follow-up, it shows the date, whether it's overdue, and a checkbox to mark it done.
- Activities can be edited and deleted from the timeline.
- Log activity opens a short form: type, description, when (defaulting to now) and an optional follow-up date. It's linked to the record the form was opened from. When it's opened from the dashboard, the form asks for the contact or deal too.
