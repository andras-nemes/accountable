# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. A change to a screen still fits a 1280px screen with the large data and with long names, websites and emails: `e2e/layout.spec.ts` checks the sections it lists, so a new screen needs adding to it.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **The spec's absolutes hold:** for every claim with "only", "never", "every" or "at once" in the parts of the spec the change touches, such as which routes are open or when a session ends, find the code or test that makes it true, framework defaults included (FastAPI's `/docs`, for one). A claim nothing enforces is Important: it has happened in the MVP ("the backend never guesses today") and again in `multi-user` (the open routes, and a removed person's session).
- **Matches the spec and plan.md:** the change does what the spec (`docs/spec.md` and the area files in `docs/specs/` it touches) and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Follows STANDARDS.md:** the code follows the coding standards in `docs/STANDARDS.md`.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor an area file in `docs/specs/` describes. Either the spec needs updating in the same change, in the area file the behaviour belongs to, or the code shouldn't be there. Check the other way round too: every decision about how Accountable looks or behaves that the change wrote in `docs/STATUS.md` must also be in the spec. A new area file must be in `docs/spec.md`'s index.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.