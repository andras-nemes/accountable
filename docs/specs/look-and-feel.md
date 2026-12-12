# Look and feel

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The look follows Accountable's brand guidelines, which take priority over any general design guidance.

## Brand

- **Fonts:**
  - Instrument Sans for headings, labels and text.
  - JetBrains Mono for money, counts, dates in tables and other figures.
  - Instrument Serif only as an occasional accent, such as a tagline.
  - The fonts are installed with the app (from the Fontsource packages), so they never need an internet connection of their own, and `npm run dev` works offline.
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

## Dark mode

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

## Theme: light, dark or system

- The theme is chosen in the user menu (see `accounts.md`): Light, Dark or System.
- **System** follows the device's own light or dark setting, and changes with it straight away, without a reload, if the device switches while Accountable is open.
- Light is the default, for a browser that has never chosen.
- The choice is remembered in the browser (its local storage), so it's still there after a reload, after signing out and in, and after Accountable restarts. It belongs to the browser, not the person: another browser starts in light mode. A browser that chose light or dark with the old toggle keeps that choice.
- It's applied before the page draws, so dark mode never shows a flash of light mode first, with System too. The sign-in screen follows it as well.

## Layout

The layout follows mockup 3, the icon rail (`docs/mockups/mockup-3-rail.html` and its screenshot), which the product owner chose on December 5, 2026. Mockups 1 and 2 are in the same folder; ideas from them are used only where the spec asks for them, such as the keyboard "Move to stage" menu from mockup 1.

**Frame:**

- A white icon rail on the left (black in dark mode), with each section's icon and its full name underneath. The rail says "Organizations", not the mockup's "Orgs", so the accessible name matches the visible text. Nothing sits at its foot: the theme is in the user menu.
- A page header on every page holding, from left to right: the page title and the short date (or a count), then the page's buttons, then the header search, 320px wide so its placeholder shows in full, and last, at the right end, the round initials button that opens the user menu. The search and the initials button end the header and line up with its top, so they're in the same place on every page, record pages with a breadcrumb included. Long titles wrap within the space reserved for them, including titles with no spaces. The pipeline has no search of its own.

The dashboard's and the pipeline's own layouts, from the same mockup, are under Layout in `dashboard.md` and `pipeline.md`.

**The user menu:**

- The initials button is a 36px circle: Midnight with white initials in light mode, Sea Mist with Midnight initials in dark mode, like the page header's main button. The initials are Instrument Sans, semibold.
- The menu opens under the button, aligned to its right edge, on a white panel (black in dark mode) with the same rounding and raised look as the other menus. Your name is in Midnight (Sea Mist in dark mode), your email under it in secondary text, then a thin divider, the three themes with a tick on the current one, another divider, and Sign out.

## The sign-in screen

- The page background, `#F0F4F5` (`#04232E` in dark mode), with one white panel in the middle (black in dark mode), rounded like the other panels, about 400px wide. No icon rail and no page header.
- At the top of the panel, "Accountable" in Instrument Sans, bold, in Midnight (Sea Mist in dark mode), with the tagline "Your sales, in one place." under it in Instrument Serif, in secondary text.
- Then the Email and Password fields, each with its label above it, and a full-width "Sign in" button: Sea Green with Midnight text, like a form's main action. While it signs in, the button says "Signing in…" and can't be pressed again.
- A wrong email or password, or an ended session, shows its message in the panel above the fields, in Raspberry's small-text shade (`#C21E4A`, or `#FF9DB4` in dark mode), with an alert icon so it doesn't rely on colour. The message's place is kept even when there's no message, so the form doesn't move when one appears.
- Locally, the panel shows "Sign in as" and one button per made-up teammate, each with their initials in a circle and their name, in place of the fields. The line "Local sign-in for development. No password needed." sits under them in secondary text.

## Words

Plain business English, short labels, no jargon and no exclamation marks:

- **Labels and buttons:** "Add deal", "Log activity", "Move to stage", "Mark as done".
- **Money:** always shown as US dollars with the $ sign.
- **Empty states:** they say what to do, such as "No activities yet. Log a call, email or note to start the timeline."

## Formats

- **Dates and numbers:** follow the browser's language and region, using `Intl.DateTimeFormat` and `Intl.NumberFormat`.
- **Amounts:** always US dollars, in the browser's number format. With a German browser, that's `12.500 $`. Expected revenue is rounded to the dollar.
- **Times:** saved in UTC and shown in the browser's local time.
- **Dates without a time:** the close date and follow-up date are saved as dates with no time zone.

## Accessibility

- Everything can be done with the keyboard, in a sensible tab order, with a visible focus ring (Cerulean, 3px). That includes moving a deal between stages without dragging.
- There's a "Skip to content" link.
- Dialogs hold the focus while they're open, close with Escape, and give the focus back to where it was.
- Every form field has a visible label, and its error is linked to it for screen readers.
- Text and controls meet WCAG 2.1 AA contrast, in light mode and in dark mode.
- The initials button is a button like any other, reachable with Tab and named "Account: Priya Shah". Its menu works with the keyboard as `accounts.md` describes, and the themes are a group of choices that say which one is chosen.
- On the sign-in screen, the email field has the focus when the screen opens, Enter in either field signs in, and the error is announced to screen readers.
- A card's late or overdue state is shown in words as well as colour.
- Charts have text alternatives, as `dashboard.md` describes.

## Loading and errors

- While data is loading, panels show quiet placeholders rather than spinners that jump around.
- While Accountable checks whether you're signed in, as it opens, the page shows only its background, so a signed-in person never sees the sign-in screen flash first. If it can't be reached then, the "Can't reach Accountable" message and its Try again button show in the sign-in screen's panel.
- If the backend can't be reached, a message says so ("Can't reach Accountable. Is it running?") with a Try again button.
