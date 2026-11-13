# Design options

Three directions, each built as real pages with the same synthetic data (fictional person, fictional lab). To view them: `npx supabase start`, `npm run dev`, then open the links below. Screenshots at 360 px and 1280 px are in `docs/screenshots/directions/`.

| | A · Ledger | B · Gauge | C · Report card |
|---|---|---|---|
| Home | [/dev/directions/ledger](http://127.0.0.1:3000/dev/directions/ledger) | [/dev/directions/gauge](http://127.0.0.1:3000/dev/directions/gauge) | [/dev/directions/reportcard](http://127.0.0.1:3000/dev/directions/reportcard) |
| Trend | [/trend](http://127.0.0.1:3000/dev/directions/ledger/trend) | [/trend](http://127.0.0.1:3000/dev/directions/gauge/trend) | [/trend](http://127.0.0.1:3000/dev/directions/reportcard/trend) |
| Confirm | [/confirm](http://127.0.0.1:3000/dev/directions/ledger/confirm) | [/confirm](http://127.0.0.1:3000/dev/directions/gauge/confirm) | [/confirm](http://127.0.0.1:3000/dev/directions/reportcard/confirm) |

## A · Ledger

![Ledger home, 360 px](screenshots/directions/ledger-home-360.png)
![Ledger trend, 1280 px](screenshots/directions/ledger-trend-1280.png)

**Idea.** A well-kept account statement. Tests are rows under ruled category headings, the value sits right-aligned as the largest thing in its row, and nothing is boxed. Reference qualities: the calm of a good banking app, tabular numerals, hairline rules.

- **Type:** Hanken Grotesk only (SIL OFL), three weights, tabular numerals.
- **Colour:** restrained. Cool off-white ground, near-black green ink, one deep green accent used only for the primary action. Above range = amber-brown with an up arrow, below = blue with a down arrow, within = grey with a tick. No red anywhere.
- **Shape and motion:** 6 px radius, no shadows, rules instead of cards. Buttons press 1 px.
- **Layout:** grouped by category. Desktop adds a left sidebar with people and sections.

**Self-critique.** The most conventional of the three: someone could guess this look from "health tracker". The value hierarchy is strong and it is the densest (most tests per screen), but it has no signature element and the home screen is long on a phone. It is the safe choice, not the memorable one.

## B · Gauge (recommended)

![Gauge home, 360 px](screenshots/directions/gauge-home-360.png)
![Gauge trend, 1280 px](screenshots/directions/gauge-trend-1280.png)

**Idea.** Every result is shown on a small ruler: the green stretch is the range printed on that report, the dot is the value. You see where a number sits without reading the range. Reference qualities: a premium fitness app's confidence, one bold colour owning the top of every screen, large friendly numerals.

- **Type:** Bricolage Grotesque for names and numbers, Figtree for text (both SIL OFL).
- **Colour:** committed. A deep petrol-blue header region on every screen, white body, a warm yellow reserved for the one primary action. Above = ochre, below = blue, within = teal, each with an icon and words.
- **Shape and motion:** 22 px radius blocks, pill buttons, blocks lift 2 px on hover, buttons compress on press.
- **Layout:** grouped by position, not category: "Outside the range on the report" first, then "Within", then "No single range". The profile switcher is a row of large chips.

**Self-critique.** Closest to the brief's "well-funded consumer product" and the easiest for someone uncomfortable with numbers. Risks: the blocks are rounded cards, which is a common pattern, so the ruler has to carry the identity; the home screen is the longest of the three on a phone; grouping by position puts out-of-range results first, which is useful but must stay strictly descriptive (it does: the heading only restates the report's own range). The ruler cannot be drawn for multi-band ranges such as HbA1c, so those rows look plainer.

## C · Report card

![Report card home, 360 px](screenshots/directions/reportcard-home-360.png)
![Report card home, 1280 px](screenshots/directions/reportcard-home-1280.png)

**Idea.** The home screen is a table: tests down the side, the last three reports across the top, the way a doctor writes results side by side. The change over time is visible before you tap anything. Reference qualities: a printed lab report, file-divider tabs, heavy rules.

- **Type:** Bitter (slab serif) for names and values, Public Sans for text (both SIL OFL).
- **Colour:** white ground, navy-black ink, marigold used as solid blocks (the latest column, the hero value), never as text.
- **Shape and motion:** 3 px radius, 3 px rules, people shown as file tabs. Buttons press 1 px.
- **Layout:** one matrix for the whole profile. The Confirm screen mirrors the lab report's own columns (Test, Result, Unit, Range).

**Self-critique.** The most distinctive and the most informative per screen; on desktop it is excellent. On a 360 px phone the older columns are small (16 px values, 12 px "Above/Below" marks), which is under the 16 px baseline the brief sets for body text, and long test names wrap. It also assumes the range was the same on every report, which real reports do not guarantee. It reads as "serious and clinical" more than "warm".

## Comparison

| | A · Ledger | B · Gauge | C · Report card |
|---|---|---|---|
| First impression | Calm, banking-like | Friendly, confident | Clinical, paper-like |
| Easiest for a less confident reader | Good | Best | Hardest on a phone |
| Shows change over time on the home screen | In words | In words | In numbers, three reports |
| Tests visible per phone screen | About 4 | About 3 | About 5 |
| Distinctiveness | Low | Medium | High |
| Accessibility baselines (text ≥ 16 px, targets ≥ 44 px, AA contrast) | Met | Met | Small text in older columns at 360 px |

Checked for all nine pages at 360 px and 1280 px: no console errors, no sideways scroll, and no automated axe violations (WCAG 2.1 A/AA). Not yet checked: 200% zoom, a screen reader, a real Android phone.

## Recommendation: B · Gauge

Most users are on an Android phone and some are older or less comfortable with numbers. The ruler answers "where does this sit against my report's range?" without reading anything, the type is the largest of the three, and it is the one that looks like a consumer product, not a lab portal. A good mix, if you want one: **B, with C's side-by-side table used on the desktop home screen and the test detail page**, where there is room for it.
