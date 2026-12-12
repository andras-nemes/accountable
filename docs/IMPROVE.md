# Improve the harness

Run this at Deploy, after the review fixes and before the merge, and after a round of testing or bug hunting.

1. Look at what went wrong on this change: the review's findings, what the person corrected (in the conversation, and commits redone or reworded in `git log`), what the checks caught, and the bugs found by hand that no test caught: each of those is a gap in the tests.
   - Also look at what had to be done again or put back by hand during the work, even when nobody called it a mistake: files restored with `git checkout`, servers stopped by hand, files reformatted by accident, a subagent given its instructions again. A chore repeated within one session counts as happening twice, and is often best fixed with a tool rather than a rule.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
   - To tell whether it happened before, look in docs/STATUS.md (earlier review findings, "Decided" notes, pitfalls), in `git log` for later commits that fixed the same kind of thing, and in code comments that explain an earlier fix.
   - A mistake seen once isn't a rule yet. If it comes from a fact about the project, such as how the development build differs from the production one, add that fact to the pitfalls in docs/STATUS.md.
3. Remove anything out of date, in these files and in docs/STATUS.md. Check each claim against git before changing it, such as which branches are merged. Read the pitfalls in docs/STATUS.md against what this change built: a change can make one untrue (`multi-user` made "There are no migrations" wrong).
4. Write in docs/STATUS.md what this round changed in the harness, and why.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
