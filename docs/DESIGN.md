# Design system: Gauge

Chosen at the Design Approval Gate on 14 Nov 2026 (see `docs/DECISIONS.md`). Live reference: `/dev/styleguide`. Tokens: `app/globals.css`. Components: `components/ui.tsx`, `components/forms.tsx`, `components/icon.tsx`.

## Direction

A confident consumer product, not a lab portal. One deep petrol-blue region owns the top of every screen and holds the title and the main action. Below it the page is white and calm. The signature element is the **ruler**: a small track on every result showing where the value sits against the range printed on its own report. On desktop, where there is room, the home screen and test detail also show results side by side in a table (borrowed from the "Report card" option).

The scene that decides light vs dark: someone at a kitchen table or in a clinic waiting room, in daylight, holding an Android phone. Light theme only.

## Type

| Role | Face | Use |
|---|---|---|
| Display | Bricolage Grotesque (SIL OFL) | Page titles, section headings, every result value |
| Text | Figtree (SIL OFL) | Everything else |

Both load through `next/font` (self-hosted at build time, no third-party request at runtime).

All sizes are in `rem`. The root is 17 px by default and 20 px with **Text size: Large** (Settings), so the whole interface scales together.

| Token | Default | Use |
|---|---|---|
| `text-5xl` / `text-4xl` | 51 / 38 px | Page title (desktop / phone), hero value |
| `text-xl` | 21 px | Section heading |
| `text-lg` | 19 px | Test names, inputs, lead text |
| `text-base` | 17 px | Body |
| `text-sm` | 15 px | Units, ranges, hints. Nothing smaller is used. |

Line height 1.5 for text, 1.05 for display. A value is always the largest thing in its block.

## Colour

Strategy: committed. Petrol carries the header region; yellow is reserved for the single primary action on a screen.

| Token | Hex | Role |
|---|---|---|
| `petrol` | `#0c3b4a` | Header region, secondary button outline |
| `petrol-2` | `#14505f` | Inactive chips on petrol |
| `ink` | `#0e2730` | Text |
| `muted` | `#4b6068` | Secondary text (7:1 on white) |
| `surface` | `#f1f5f5` | Blocks |
| `track` / `line` | `#d5dee0` / `#e2e9ea` | Ruler track, input borders, dividers |
| `sun` / `sun-soft` | `#f6bc45` / `#fff3dc` | Primary action; "needs a look" background |
| `within` | `#0b6e66` | Within the report's range (with a tick) |
| `above` | `#8f4700` | Above the report's range (with an up arrow) |
| `below` | `#1d5ba6` | Below the report's range (with a down arrow) |
| `danger` | `#a32020` | Errors and delete actions only |

There is no red/green "bad/good" coding. Above and below are two neutral colours, and colour is never the only signal: every status has an icon and words.

## Shape, depth, motion

- Radius: 22 px blocks, 16 px fields, full pills for buttons and chips.
- Depth: flat. The only shadow is on the ruler's marker.
- Motion: buttons compress slightly on press; links and blocks respond on hover. Nothing animates on scroll or on load. `prefers-reduced-motion` removes all transitions.
- Focus: a 3 px ring, yellow on petrol and petrol on white.

## Layout

- Built for 360 px first. One column on phones, two from 768 px. Content width 1080 px; reading pages 560–720 px.
- 16 px page gutter on phones, 32 px from 768 px.
- Every tap target is at least 48 px high.
- One primary (yellow) action per screen.

## Components

`Page` (petrol hero + main + disclaimer footer) · `H1`, `H2` · `Button`, `ButtonLink` (primary, secondary, onDark, quiet, danger) · `Field`, `SelectField` · `ActionForm`, `SubmitButton` (server-action forms that keep what was typed on error) · `Block` · `Ruler` · `PositionTag` · `Notice` (info, attention, error) · `EmptyState` · `Disclaimer` · `ProfileSwitcher` · `Icon` (one authored set, 1.75 stroke).

Native elements are used for dialogs, selects and date pickers.

## Voice

Plain, short, human. "Add report", not "Upload document". Say what happened and what to do next. Spell out abbreviations beside the short name: "TSH (Thyroid Stimulating Hormone)". Never judge a value: only "within / above / below the range printed on your report", "up from", "down from".

## Do

- Make the value the hero of its block.
- Use the ruler only with the range from the same report. No range on the report means no ruler.
- Keep a visible label on every input.
- Write real empty, loading and error states.

## Don't

- Purple or indigo gradients, glass effects, glows, gradient text.
- Emoji as icons, a second icon set, decorative illustrations.
- Red for a result. Red means an error in the app or a delete button.
- Words like "normal", "deficient", "improving", "dangerous", "you should".
- A grid of stat tiles. A dashboard that says nothing.
- Text below 15 px, or a tap target below 48 px.
- More than one yellow button on a screen.
