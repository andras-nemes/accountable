# Dashboard

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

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
8. **Recent activity:** the 10 newest activities and stage changes across everything, each linked to its record. Each activity shows who added it ("by Priya Shah"), as in a timeline.

Every chart has a text alternative: an accessible name that sums it up, and its figures available as a table for screen readers.

## Layout

1. A Midnight panel with the open pipeline value, the expected revenue, the number of open deals and how many are late. Beside them, a block for each open stage showing its value and expected revenue, with a pair of bars comparing them.
2. Revenue won by month as a line chart, next to deals won by month as a bar chart. Each has a few figures above it:
   - Revenue: the last 12 months, this month so far, and the best month.
   - Deals: the deals won, the win rate, and the average deal.
3. The funnel as horizontal bars, follow-ups, and recent activity.
   - Follow-ups have tabs (Overdue, Today, Next 7 days), with Overdue shown first when there are any, and a checkbox on each to mark it done.
   - A Log activity button in the dashboard header opens the activity form with a field to pick the contact or deal.
