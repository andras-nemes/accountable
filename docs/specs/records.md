# Records and rules

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Records

There are four kinds of record, plus the stage changes Accountable keeps by itself:

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with its stage in the pipeline.
- **Activity:** a note, call or email with a contact or deal: something that happened, or with a follow-up date, something that needs to happen.

All four have an id, a created time and an updated time, and who added them and who last changed them, which Accountable keeps (see `accounts.md`). Required fields are marked ★. Everything else is optional.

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

When two people change the same deal at the same time, each saved stage transition starts from the stage committed by the preceding save.

In the deal form, choosing a new stage fills in its usual probability and, for Won or Lost, today's close date. Either can be changed before saving.

A deal created or edited into Won or Lost with no close date gets today's. A close date that's given is kept.

### Late deals and overdue follow-ups

- A deal is **late** when it's still open and its close date is before today.
- A follow-up is **overdue** when it isn't done and its date is before today. It's **due today** on its date.
- "Today" is the browser's local date. The frontend sends it to the backend with each request that needs it, so the backend never guesses a time zone.
