# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` already describes the finished behaviour ("Dark mode", "Light and dark mode", "Colours" under Architecture, and the tests), so this plan says how to get there, in what order, and how we'll know it works.

## The approach in short

- **One switch, on the root element.** Dark mode is `data-mode="dark"` on `<html>`. Light mode has no attribute, so today's `:root` values stay exactly as they are and are the default.
- **Every colour is a token first.** Today about 40 colours live outside `tokens.css`: literals in `global.css`, in the Recharts props, in `STAGE_COLORS` and in a few inline styles. They move into tokens with their current light values before any dark value exists, so light mode can be proven unchanged on its own.
- **Dark values in one block.** `tokens.css` gets one `:root[data-mode='dark']` block that gives the same tokens their dark values. Components and charts use only `var(--…)`, so nothing else needs to know about the mode.
- **Applied before the page draws.** A few lines of inline script in `index.html`'s `<head>` read local storage and set the attribute before the stylesheet and React load, so there is no flash of light.
- **No new dependencies.** It's a CSS attribute, a local storage key and a button. A theming library would add nothing here.

The storage key is `accountable.mode`, holding `dark` or `light`. Anything else, or local storage that can't be read, means light.

## Files that change

### Frontend

| File | Change |
|---|---|
| `frontend/index.html` | An inline script in `<head>`, before anything else loads, that reads `accountable.mode` and sets `data-mode="dark"` on `<html>`. Wrapped in `try`, so blocked storage falls back to light |
| `frontend/src/styles/tokens.css` | New tokens for every colour that's a literal today (see below), with today's light values. Then the `:root[data-mode='dark']` block with the dark values, and `color-scheme: dark` in it so scrollbars, date pickers and other native controls go dark too |
| `frontend/src/styles/global.css` | Every literal colour (`#fff`, `#f7fafa`, `#e6eef0`, the hover and pressed shades of the buttons, the backdrop, the shadows, the loading placeholder's shades, the white overlays on the Midnight panels) replaced by its token. New rules for the toggle at the foot of the rail |
| `frontend/src/lib/stages.ts` | `STAGE_COLORS` holds `var(--stage-new)`, `var(--stage-new-text)` and so on instead of hex, so stages follow the mode wherever they're used. The values move to `tokens.css` |
| `frontend/src/lib/mode.ts` (new) | `readMode()`, `applyMode(mode)` and `saveMode(mode)`, plus the `MODE_STORAGE_KEY` constant. Small functions with one job each |
| `frontend/src/components/ModeToggle.tsx` (new) | The rail's toggle: a `<button>` with the moon and "Dark mode", or the sun and "Light mode". It holds the mode in state, starting from `readMode()`, and on click applies and saves the other one |
| `frontend/src/components/AppShell.tsx` | The toggle at the foot of the rail, after the `<nav>`, so it's the last thing in the rail on every page |
| `frontend/src/components/Icon.tsx` | Two new line icons, `moon` and `sun`, in the same style as the section icons |
| `frontend/src/features/dashboard/RevenueChart.tsx` | Grid, ticks, line, area, best-month marker and tooltip colours become tokens (`--chart-grid`, `--chart-tick`, `--chart-line`, `--tooltip-bg`, `--tooltip-ink`, `--tooltip-label`) |
| `frontend/src/features/dashboard/WonChart.tsx` | The same, plus the bars (`--chart-bar`, `--chart-bar-current`), the hover cursor and the value labels |
| `frontend/src/features/dashboard/StageBreakdown.tsx` | The bar shades and the stage gradient on the Midnight panel use tokens |
| `frontend/src/features/dashboard/RecentActivity.tsx` | `TYPE_COLORS` uses the stage tokens instead of hex |
| `frontend/src/features/dashboard/Funnel.tsx` | Nothing beyond `STAGE_COLORS`, which now follows the mode. Checked by eye in dark mode |
| `frontend/src/components/Badges.tsx`, `Timeline.tsx`, `features/pipeline/Column.tsx`, `MoveToStageMenu.tsx`, `pages/PipelinePage.tsx` | No code change expected: they read `STAGE_COLORS` or tokens already. Each is checked in dark mode |

### New tokens

The literals become tokens named for what they're for, not what colour they are, so the dark block can give each its own value:

- **Surfaces:** `--row-hover`, `--row-alt`, `--button-quiet`, `--backdrop`, `--shadow`, `--skeleton-from`, `--skeleton-to`, `--late-card`.
- **The Midnight panels** (dashboard top panel, pipeline summary bar): `--hero`, `--hero-ink`, `--hero-overlay`.
- **The header's main button:** `--primary-bg`, `--primary-ink`, `--primary-hover`.
- **Stages:** `--stage-<stage>`, `--stage-<stage>-text`, `--stage-<stage>-tint`, `--stage-<stage>-on` for each of the six.
- **Charts:** as listed against the chart files above.
- **Text on colour:** `--on-strong` for today's white on Cerulean, Raspberry and Midnight.

### Dark values proposed

From the spec, plus the values the spec leaves to this plan. Contrast ratios worked out for this plan and checked again by the unit test in Proof:

| Token | Dark value | Why |
|---|---|---|
| `--page` | `#04232E` | Brand skill |
| `--panel` | `#000000` | Brand skill |
| `--ink` | `#CDD8DB` | 14.4:1 on black |
| `--muted` | `#8FA5AC` | 8.2:1 on black, 6.3:1 on the page |
| `--green-t`, `--marigold-t`, `--coral-t`, `--cerulean-t`, `--raspberry-t` | `#06D6A0`, `#FFC145`, `#F78C6B`, `#3FB6DD`, `#FF9DB4` | Spec. 8.9–13:1 on black, 6.9–10:1 on the page, 5.1–7.5:1 on Midnight |
| `--green-tint`, `--marigold-tint`, `--coral-tint`, `--cerulean-tint`, `--raspberry-tint`, `--grey-tint` | `#01271D`, `#2E230C`, `#2C1913`, `#031920`, `#2B0D14`, `#1C2021` | Each colour at 18% on black. Its text shade on it is 6.4–9.5:1 |
| `--hero` | `#073B4C` (stays Midnight) | Spec. Sea Mist on it is 8.3:1 |
| `--primary-bg` / `--primary-ink` | `#CDD8DB` / `#073B4C` | Spec, 8.3:1 |
| `--stage-won` / `--stage-won-on` | `#CDD8DB` / `#073B4C` | Spec |
| `--stage-lost` / `--stage-lost-on` | `#5F7A83` / `#FFFFFF` | Spec's grey. Midnight on it would be only 2.6:1, so its text is white (4.6:1) |
| `--late-card` | `#260B12` | Raspberry at 16% on black. Sea Mist on it 12.7:1, the Raspberry shade 9.4:1 |
| `--line` | `#1A3F4A` | Dividers and the chart grid. Not text, so no ratio needed, but visible on black |
| `--backdrop` | `rgba(0, 0, 0, 0.6)` | Dims the dark page behind a dialog |
| `--focus` | Cerulean, 3px, unchanged | 5.3:1 on black, 4.1:1 on the page: above the 3:1 for focus indicators |

The product owner judges these by eye in the screenshots. If one changes, it changes in `tokens.css` and nowhere else.

### Tests

| File | Change |
|---|---|
| `frontend/src/lib/mode.test.ts` (new) | Reading, applying and saving the mode |
| `frontend/src/components/ModeToggle.test.tsx` (new) | The button's name, icon and behaviour |
| `frontend/src/styles/tokens.test.ts` (new) | Contrast of every text-on-surface pair, in both modes, read from `tokens.css` |
| `frontend/src/styles/colours.test.ts` (new) | No colour literals anywhere in `frontend/src` except `tokens.css` |
| `frontend/src/App.test.tsx` | The toggle is in the rail |
| `e2e/mode.spec.ts` (new) | The toggle, the reload, the no-flash check and the four screenshots |
| `e2e/accessibility.spec.ts` | Every check runs in light mode and again in dark mode |
| `e2e/helpers.ts` | A `useDarkMode(page)` helper that sets the stored mode before the page loads |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/plan.md` | This plan |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | Written by `e2e/mode.spec.ts` |
| `docs/walkthrough/*.png` | Rewritten by the walkthrough, which now shows the toggle in the rail. Committed once |
| `docs/spec.md` | Already describes dark mode. Updated only if a value or behaviour ends up different from what it says |
| `docs/STATUS.md` | What's done, at the end |

No backend file changes.

## Order of work

Each phase ends with `npm run check:quick` passing and a commit, so any phase can be reviewed or undone on its own.

### Phase 0: a baseline of light mode

1. Run the walkthrough on this branch before touching any code, and copy `docs/walkthrough/*.png` to the scratchpad. These are the "before" pictures for phase 1.

### Phase 1: every colour becomes a token, and light mode doesn't change

1. Add the new tokens to `tokens.css` with exactly today's light values.
2. Replace every literal in `global.css` with its token.
3. Move `STAGE_COLORS`' hex values into stage tokens, and make `stages.ts` refer to them.
4. Replace the literals in the chart, stage breakdown and recent activity components.
5. Write `colours.test.ts`, so a literal can't creep back in.
6. Run the walkthrough again and compare its screenshots with phase 0's. They must be pixel-for-pixel identical. Any difference is a token with the wrong value, and gets fixed before moving on.

### Phase 2: the dark values

1. Add the `:root[data-mode='dark']` block to `tokens.css`, with the values above and `color-scheme: dark`.
2. Write `tokens.test.ts`, which checks the contrast of every pair in both modes.
3. Look at each screen in Chrome with the attribute set by hand in the developer tools. Nothing switches it yet.

### Phase 3: the toggle and remembering the choice

1. `lib/mode.ts` and its tests.
2. The inline script in `index.html`, using the same key.
3. The `moon` and `sun` icons, `ModeToggle` and its tests.
4. The toggle at the foot of the rail in `AppShell`, styled like the section links, and the `App.test.tsx` check.

### Phase 4: every surface follows the mode

Go through every screen and state in dark mode in Chrome, and fix what doesn't follow with tokens only:

1. The dashboard: top panel, both charts with their tooltips and labels, funnel, follow-up tabs, recent activity.
2. The pipeline: summary bar, columns, cards, late cards, the move menu, quick add, a card being dragged.
3. The tables, record pages and timelines, badges and the Late label.
4. Every dialog and its backdrop, the delete question, the header search results, toasts, the "Can't reach Accountable" message, loading placeholders, empty states, form errors, date inputs.
5. The focus ring on every kind of control, using the keyboard.
6. No errors in the console.

### Phase 5: end-to-end tests and screenshots

1. `useDarkMode` in `e2e/helpers.ts`.
2. `e2e/mode.spec.ts`, including the four screenshots.
3. The dark mode pass in `e2e/accessibility.spec.ts`. Fix any contrast problem axe finds in `tokens.css`.
4. `npm run check`, the full one with the end-to-end tests.

### Phase 6: docs and sign-off

1. Check `docs/spec.md` against what was built, and bring it into line where they differ.
2. Update `docs/STATUS.md`.
3. Commit the four screenshots and the rewritten walkthrough.
4. The product owner looks at the four screenshots and judges the dark colours. Any change goes in `tokens.css`, then `npm run check` again.

## Risks

| Risk | What we do about it |
|---|---|
| **Light mode drifts** while ~40 colours move into tokens, against the rule that it looks exactly as today | Phase 1 changes no colour and is proven by identical screenshots before any dark value exists. After that, light values in `:root` aren't touched |
| **A flash of light** before dark mode applies | The inline script runs in `<head>` before the stylesheet and the app. The end-to-end test blocks the app's JavaScript entirely and checks the page is still dark, which proves the script alone does it |
| **The storage key in two places**: the inline script, which can't import, and `lib/mode.ts` | A unit test reads `index.html` and checks it uses `MODE_STORAGE_KEY`, the way `testdata/` keeps the field rules in step |
| **Recharts colours in SVG attributes.** Recharts sets `fill` and `stroke` as attributes, and they must take `var(--…)` | Chrome resolves `var()` in SVG presentation attributes, and this is a common Recharts pattern. The end-to-end test reads the line's computed stroke in dark mode. If it ever fails, the charts read the tokens with `getComputedStyle` when the mode changes |
| **Stray colours come back later** and break dark mode quietly | `colours.test.ts` fails on any colour literal outside `tokens.css` |
| **Text on Lost** would fail contrast if it stayed Midnight (2.6:1 on `#5F7A83`) | Each stage has its own `--stage-<stage>-on` token, and Lost's is white in dark mode (4.6:1). `tokens.test.ts` checks it |
| **Dialogs, menus and toasts don't stand out** on a black panel, because today they're lifted by Midnight shadows that disappear on black | They use the `--backdrop` dim and a `--shadow` token whose dark value is a faint Sea Mist ring. The product owner judges this in the dialog screens. If it's not enough, raised surfaces get their own `--raised` token, a step lighter than black |
| **Native controls stay light**: date pickers, scrollbars, select arrows | `color-scheme: dark` in the dark block |
| **Local storage blocked or holding junk** | Read in a `try`, anything but `dark` means light, and the toggle still works for the visit |
| **Unit tests leak the mode**, since Vitest runs with `isolate: false` | The mode tests clear local storage and remove the attribute after each test |
| **The end-to-end run gets slower** with axe running twice | The dark pass reuses the same screen list in a loop, so it adds only the axe time per screen. If the run grows by more than about 20 seconds, run the dark pass on the five main screens and the dialogs only |
| **The walkthrough screenshots all change** because the rail gains the toggle | Expected. Commit them once, in phase 6, and say so in the commit message |

## Proof

The change is done when every test below passes in `npm run check`, the four screenshots are saved, and the product owner has signed off the colours.

### Frontend unit tests (Vitest)

**`lib/mode.test.ts`**
- With nothing stored, the mode is light.
- With `dark` stored, the mode is dark. With `light`, or any other value, it's light.
- When reading local storage throws, the mode is light and nothing else throws.
- Applying dark sets `data-mode="dark"` on `<html>`. Applying light removes it.
- Saving stores the mode under `accountable.mode`. When storage throws, saving fails quietly.
- `index.html` uses the same storage key as `MODE_STORAGE_KEY`.

**`components/ModeToggle.test.tsx`**
- In light mode it's a button named "Dark mode", showing the moon.
- Clicking it switches to dark: the page has `data-mode="dark"`, `dark` is stored, and the button is now named "Light mode" with the sun.
- Clicking again goes back to light, with the attribute gone and `light` stored.
- It works from the keyboard with Enter and with Space.
- When the page loads with `dark` stored, it starts as "Light mode".

**`App.test.tsx`**
- The rail holds the five section links and then the toggle, on every section.

**`styles/tokens.test.ts`**
- Each text-on-surface pair meets 4.5:1 in light mode and in dark mode: ink and secondary text on the page and on panels, the five brand text shades on the page, panels, their tints and the Midnight panel, the text on each stage colour, the header's main button, the form's main button, text on late cards.
- The focus ring meets 3:1 against the page and panels in both modes.
- Every token in the dark block also exists in light mode, so no colour is dark-only by mistake.

**`styles/colours.test.ts`**
- No `.css`, `.ts` or `.tsx` file in `frontend/src` other than `tokens.css` contains a hex, `rgb()` or `hsl()` colour.

### End-to-end tests (Playwright)

**`e2e/mode.spec.ts`**
- A new browser starts in light mode: the toggle says "Dark mode" and the page background is `#F0F4F5`.
- The toggle switches every section to dark: visiting the dashboard, organizations, contacts, deals and pipeline, each has a `#04232E` page background and black panels, and the toggle says "Light mode" and is in the same place in the rail.
- The choice is remembered after a reload, and after going to another section.
- Switching back to light is remembered after a reload too.
- No flash of light: with `dark` stored and the app's JavaScript blocked, the page is already dark.
- The toggle works from the keyboard, with Tab then Enter.
- The charts follow the mode: in dark mode, the revenue line's computed stroke and the chart tick colour are the dark tokens' values.
- A dialog, the move menu and a toast in dark mode have dark surfaces.
- Saves the dashboard and the pipeline in light and in dark mode to `docs/changes/dark-mode/` (`dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`).
- No errors in the console, as every end-to-end test checks.

**`e2e/accessibility.spec.ts`**
- Every existing check (the five sections, the record pages, every dialog with errors showing, the delete question, the header search, the move menu and the quick add form) runs again in dark mode, with no WCAG 2.1 AA problems.

**Existing end-to-end tests**
- The walkthrough, keyboard, persistence, offline and speed tests still pass unchanged in light mode. The keyboard test reaches the toggle in its tab order.

### Checked by eye

- Phase 1: the walkthrough screenshots are identical before and after the colours became tokens.
- Phase 4: every screen and state in dark mode in Chrome, with no console errors.
- Phase 6: the product owner signs off the four screenshots.
