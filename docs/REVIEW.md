# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. A change to a screen still fits a 1280px screen with the large data and with long names, websites and emails: `e2e/layout.spec.ts` checks the sections it lists, so a new screen needs adding to it.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `docs/spec.md` and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Follows STANDARDS.md:** the code follows the coding standards in `docs/STANDARDS.md`.
- **Described by spec.md:** flag any code that `docs/spec.md` doesn't describe. Either the spec needs updating in the same change, or the code shouldn't be there. Check the other way round too: every decision about how Accountable looks or behaves that the change wrote in `docs/STATUS.md` must also be in `docs/spec.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.