# Look and feel

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The look follows Accountable's brand guidelines, which take priority over any general design guidance.

## Brand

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

## Light and dark mode

- A toggle at the foot of the icon rail, under the five sections, switches between the two modes. It's on every page, in the same place. Like the section links, it shows an icon with its name underneath: a moon and "Dark mode" in light mode, a sun and "Light mode" in dark mode. Its name says which mode it switches to.
- Light mode is the default.
- The choice is remembered in the browser (its local storage), so it's still there after a reload and after Accountable restarts. It's applied before the page draws, so dark mode never shows a flash of light mode first. Another browser starts in light mode.
- Accountable doesn't follow the device's own dark mode setting.

## Layout

The layout follows mockup 3, the icon rail (`docs/mockups/mockup-3-rail.html` and its screenshot), which the product owner chose on December 5, 2026. Mockups 1 and 2 are in the same folder; ideas from them are used only where the spec asks for them, such as the keyboard "Move to stage" menu from mockup 1.

**Frame:**

- A white icon rail on the left (black in dark mode), with each section's icon and its full name underneath. The rail says "Organizations", not the mockup's "Orgs", so the accessible name matches the visible text. The light and dark mode toggle sits at its foot.
- A page header holding the page title and the short date, search, and the page's buttons.

The dashboard's and the pipeline's own layouts, from the same mockup, are under Layout in `dashboard.md` and `pipeline.md`.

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
- The mode toggle is a button like any other: reachable with Tab, used with Enter or Space, and named after the mode it switches to.
- A card's late or overdue state is shown in words as well as colour.
- Charts have text alternatives, as `dashboard.md` describes.

## Loading and errors

- While data is loading, panels show quiet placeholders rather than spinners that jump around.
- If the backend can't be reached, a message says so ("Can't reach Accountable. Is it running?") with a Try again button.
