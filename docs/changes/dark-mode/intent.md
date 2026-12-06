# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

Answered by the product owner on December 6, 2026:

- **The toggle** is a button at the foot of the icon rail, under the five sections, with a moon or sun icon and its name underneath ("Dark mode" or "Light mode"), like the section links. It's in the same place on every page.
- **The colours** follow the brand skill's dark mode: page background `#04232E`, with black panels and cards, and lighter shades of the brand colours for small text on dark surfaces. What is Midnight in light mode (the dashboard's top panel, the pipeline's summary bar, the header's main button and the Won stage) would almost vanish on black, so the plan proposes a dark-mode version of each within the brand palette, checked for contrast. The product owner judges them by eye in the screenshots.
- **The choice is remembered in the browser**, in its local storage, so it survives a reload and a restart of the app with no backend change. It's applied before the page draws, so dark mode never flashes light first. Another browser starts in light mode.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
