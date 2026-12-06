# Echo Design Tokens

This document records the design tokens currently implemented in `app/globals.css`. That stylesheet is the source of truth; update it and this document together when tokens change.

## Foundations

| Category | Token | Value |
| --- | --- | --- |
| Sans-serif | `--font-sans` / `--font-geist-sans` | Geist |
| Monospace | `--font-mono` / `--font-geist-mono` | Geist Mono |
| Heading | `--font-heading` | Sans-serif |
| Base radius | `--radius` | `0.625rem` |

The body uses Geist with a sans-serif fallback. Radius utilities are derived from `--radius`:

| Utility token | Value |
| --- | --- |
| `--radius-sm` | `0.6 × --radius` |
| `--radius-md` | `0.8 × --radius` |
| `--radius-lg` | `--radius` |
| `--radius-xl` | `1.4 × --radius` |
| `--radius-2xl` | `1.8 × --radius` |
| `--radius-3xl` | `2.2 × --radius` |
| `--radius-4xl` | `2.6 × --radius` |

## Semantic colors

Color values use the CSS `oklch()` color space. The light tokens are defined in `:root`; `.dark` overrides them for dark mode.

| Token | Light | Dark | Intended use |
| --- | --- | --- | --- |
| `--background` | `oklch(1 0 0)` | `oklch(0.145 0 0)` | Page background |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | Primary text and foreground |
| `--card` | `oklch(1 0 0)` | `oklch(0.205 0 0)` | Card surfaces |
| `--card-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | Card text |
| `--popover` | `oklch(1 0 0)` | `oklch(0.205 0 0)` | Popover surfaces |
| `--popover-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | Popover text |
| `--primary` | `oklch(0.205 0 0)` | `oklch(0.922 0 0)` | Primary actions and emphasis |
| `--primary-foreground` | `oklch(0.985 0 0)` | `oklch(0.205 0 0)` | Text/icons on primary |
| `--secondary` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` | Secondary surfaces |
| `--secondary-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` | Text/icons on secondary |
| `--muted` | `oklch(92.797% 0.00011 271.152)` | `oklch(0.269 0 0)` | Subdued surfaces |
| `--muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` | Secondary text |
| `--accent` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` | Subtle highlights and hover surfaces |
| `--accent-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` | Text/icons on accent |
| `--destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` | Destructive actions and states |
| `--border` | `oklch(0.922 0 0)` | `oklch(1 0 0 / 10%)` | Borders and separators |
| `--input` | `oklch(0.922 0 0)` | `oklch(1 0 0 / 15%)` | Input borders |
| `--ring` | `oklch(0.708 0 0)` | `oklch(0.556 0 0)` | Focus rings |

## Sidebar colors

| Token | Light | Dark |
| --- | --- | --- |
| `--sidebar` | `oklch(0.985 0 0)` | `oklch(0.205 0 0)` |
| `--sidebar-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--sidebar-primary` | `oklch(0.205 0 0)` | `oklch(0.488 0.243 264.376)` |
| `--sidebar-primary-foreground` | `oklch(0.985 0 0)` | `oklch(0.985 0 0)` |
| `--sidebar-accent` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` |
| `--sidebar-accent-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` |
| `--sidebar-border` | `oklch(0.922 0 0)` | `oklch(1 0 0 / 10%)` |
| `--sidebar-ring` | `oklch(0.708 0 0)` | `oklch(0.556 0 0)` |

## Data visualization colors

| Token | Value (both themes) |
| --- | --- |
| `--chart-1` | `oklch(0.87 0 0)` |
| `--chart-2` | `oklch(0.556 0 0)` |
| `--chart-3` | `oklch(0.439 0 0)` |
| `--chart-4` | `oklch(0.371 0 0)` |
| `--chart-5` | `oklch(0.269 0 0)` |

## Decorative palette

These are shared by light and dark themes and are exposed as `--color-1` through `--color-5`.

| Token | Value |
| --- | --- |
| `--color-1` | `oklch(66.2% 0.225 25.9)` |
| `--color-2` | `oklch(60.4% 0.26 302)` |
| `--color-3` | `oklch(69.6% 0.165 251)` |
| `--color-4` | `oklch(80.2% 0.134 225)` |
| `--color-5` | `oklch(90.7% 0.231 133)` |

## Usage and behavior

- Prefer semantic utilities such as `bg-background`, `text-foreground`, `bg-card`, `border-border`, and `ring-ring` over hard-coded colors.
- Theme-aware tokens switch when the `dark` class is applied to the document root. The theme preference can be light, dark, or system.
- The global base layer applies `border-border` to elements and uses `outline-ring/50` for outlines.
- Reduced motion is enabled with the `reduced-motion` class on the document root; it minimizes animation and transition durations and disables smooth scrolling.
- Compact feed spacing is enabled with the `compact-feed` class; post cards use `0.75rem` padding.
