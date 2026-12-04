# BetWise design system: "trading desk"

BetWise is a phone-first betting and FPL tool that people check many times a day, often quickly.
The look is a dark trading desk: dark by default, dense rows of numbers, colour only where it
means something. A light theme is one tap away (the sun/moon button in the header) and uses the
same roles.

Tokens are CSS variables in `footy/ui.py` (`CSS`). Pages use the names, never raw values.

## Colour

| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg` | `#0b0d10` | `#f3f4f6` | Page background |
| `--card` | `#14171c` | `#ffffff` | Cards, panels, tab bar |
| `--raise` | `#1b1f25` | `#f6f7f9` | Inputs, inner boxes, chips, segmented control |
| `--line` | `#262b32` | `#e1e4e8` | Borders and row dividers |
| `--ink` | `#e9ebee` | `#111418` | Main text |
| `--muted` | `#9ba4ae` | `#59616b` | Secondary text (≥ 5:1 on `--bg` and `--card`) |
| `--accent` | `#2fd182` | `#0a7d4f` | Primary actions, selected tab, links, **positive value** |
| `--on-accent` | `#04140c` | `#ffffff` | Text on accent buttons |
| `--accent-soft` | 14% accent | 10% accent | Secondary buttons, selected chip background |
| `--warn` | `#f2b33d` | `#9a5b00` | Cautions: drifting prices, "read this first" lines |
| `--neg` | `#ff6b5e` | `#c42b1c` | Negative edge, losses, L in form |
| `--home` / `--draw` / `--away` | `#2fd182` / `#5c6670` / `#5b9cff` | `#0a7d4f` / `#a3abb4` / `#2f62d1` | Probability bars only |

Rules: green means "good for you" (value, a win, a selected action). Red means bad, amber means
check this. Never show meaning by colour alone: edges keep their + / − sign, form keeps W/D/L.

## Typography

System UI font (`-apple-system, …`). All numbers use `tabular-nums` so columns line up; prices
and probabilities in rows use the `.num` treatment (semi-bold, tabular).

| Size | Use |
|---|---|
| 11px | Tab labels, tiny captions |
| 12px | `.sub` meta lines, table headers, labels |
| 13px | Notes, chips, tables |
| 15px | Body and list rows (dense by design) |
| 16px | Inputs and selects (stops iOS zooming) |
| 17px | Card titles (`h2`) |
| 20px / 24px | Box numbers (`.mk b`), big figures (`.big`) |

Weights: 500 body, 600 labels and names, 700 numbers, 800 brand.

## Spacing, shape, depth

- 4px scale: 4, 8, 12, 16, 24. Page gutter 16px, content max width 760px.
- Radius: 6px small (chips, pills, inputs inside rows), 10px everything else (cards, inputs, buttons).
- No shadows in dark. Light uses one hairline shadow (`--shadow`) on cards.

## Components

- **Card** (`.card`, `.fx`): `--card` on `--bg`, 1px `--line` border, 10px radius, 12px padding.
- **Row** (`.mrow`): label column grows (`.l`, may wrap), numbers fixed-width and right-aligned.
- **Boxes** (`.kpi`, `.grid` of `.mk`): wrap onto new lines, never scroll sideways or clip.
- **Buttons**: primary `button.b` (accent fill), secondary `button.b.ghost` (accent-soft),
  quiet `.back`/links (accent text). All ≥ 40px tall, visible focus ring (`--accent` outline).
- **Inputs / selects**: `--raise` fill, full width of their grid cell, 40px tall, label above.
- **Segmented control** (`.seg`): top-of-screen switch between related screens.
- **Chips** (`.chip`): horizontal-scrolling filters; selected = accent-soft with accent text.
- **How this works** (`details.info`): long explanations collapse behind this, closed by default.
- **Filters** (`details.filters`): a screen with more than three controls folds them away and
  shows the current choices in the summary line.
- **Tab bar**: five tabs, line icons, centred on wide screens.

## Icons and imagery

One inline SVG line-icon set (24px grid, 1.75 stroke, `currentColor`) in `ICONS` in `footy/ui.py`.
No emoji in the interface. Club crests come from FotMob; while loading, or if missing, a coloured
circle with the club's initials shows instead.
