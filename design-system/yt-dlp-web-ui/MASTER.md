# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** yt-dlp Web UI
**Generated:** 2026-12-11 14:00:46
**Category:** Developer Tool / IDE
**Token files:** `tokens.json` (W3C Design Tokens Community Group JSON).
**CSS variables:** `tokens.css` (`:root` custom properties).
Token files are master-level only; `--page` overrides do not emit tokens.

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#1E293B` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#334155` | `--color-secondary` |
| On Secondary | `#FFFFFF` | `--color-on-secondary` |
| Accent/CTA | `#22C55E` | `--color-accent` |
| On Accent/CTA | `#0F172A` | `--color-on-accent` |
| Background | `#0F172A` | `--color-background` |
| Foreground | `#F8FAFC` | `--color-foreground` |
| Card | `#1B2336` | `--color-card` |
| Card Foreground | `#F8FAFC` | `--color-card-foreground` |
| Muted | `#272F42` | `--color-muted` |
| Muted Foreground | `#94A3B8` | `--color-muted-foreground` |
| Border | `#475569` | `--color-border` |
| Destructive | `#EF4444` | `--color-destructive` |
| On Destructive | `#000000` | `--color-on-destructive` |
| Ring | `#FFFFFF` | `--color-ring` |

**Color Notes:** Code dark + run green

### Typography

- **Heading Font:** JetBrains Mono
- **Body Font:** IBM Plex Sans
- **Mood:** code, developer, technical, precise, functional, hacker
- **Google Fonts:** [JetBrains Mono + IBM Plex Sans](https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
```

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #22C55E;
  color: #0F172A;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #F8FAFC;
  border: 2px solid #1E293B;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #0F172A;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #1E293B;
  outline: none;
  box-shadow: 0 0 0 3px #1E293B20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Dark Mode (OLED)

**Keywords:** Dark theme, low light, high contrast, deep black, midnight blue, eye-friendly, OLED, night mode, power efficient

**Best For:** Night-mode apps, coding platforms, entertainment, eye-strain prevention, OLED devices, low-light

**Key Effects:** Minimal glow (text-shadow: 0 0 10px), dark-to-light transitions, low white emission, high readability, visible focus

### Page Pattern

**Pattern Name:** FAQ/Documentation Landing

- **Conversion Strategy:** Reduce support tickets. Track search analytics. Show related articles. Contact escalation path.
- **CTA Placement:** Search bar prominent + Contact CTA for unresolved questions
- **Section Order:** Hero with search bar > Popular categories > FAQ accordion > Contact/support CTA

---

## Anti-Patterns (Do NOT Use)

- ❌ Light mode default
- ❌ Slow performance

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

---

## Project Addendum — yt-dlp Web UI (MUI v6 mapping)

> 上文的 `Primary #1E293B` **不作为 MUI `palette.primary`**：本应用让用户自选强调色
> （`settings.accent` = `default` | `red`），`primary` 必须留给强调色。
> `#1E293B/#334155` 用作 **neutral / surface 层**。绿色只做「完成」语义色。

### Token mapping (light + dark)

| Role | Dark | Light | MUI key |
|------|------|-------|---------|
| Page background | `#0F172A` | `#F8FAFC` | `background.default` |
| Card / table / drawer | `#1B2336` | `#FFFFFF` | `background.paper` |
| Muted surface (thead, hover) | `#272F42` | `#F1F5F9` | custom `--muted` |
| Text primary | `#F8FAFC` | `#0F172A` | `text.primary` |
| Text secondary | `#94A3B8` | `#64748B` | `text.secondary` |
| Divider / border | `rgba(241,245,249,.10)` | `#E2E8F0` | `divider` |
| Success / completed | `#22C55E` | `#15803D` | `success.main` |
| Info / running | `#38BDF8` | `#0284C7` | `info.main` |
| Warning | `#F59E0B` | `#B45309` | `warning.main` |
| Error | `#EF4444` | `#DC2626` | `error.main` |
| Focus ring | `#FFFFFF` | `#1E293B` | `*:focus-visible` outline 2px + offset 2px |

Contrast note: `#22C55E` on white ≈ 3.1:1 — light mode **must** use `#15803D` for text/icons.

### Typography

- Body / labels: `Roboto` (already bundled via `@fontsource/roboto`)
- Numbers, URLs, log, speed/size/progress: `Roboto Mono` (`@fontsource/roboto-mono`), with
  `font-variant-numeric: tabular-nums` on all numeric table cells
- Base 14px (`0.875rem`), line-height 1.5, table cells 13px
- `button.textTransform: none`, weight 500
- ⚠️ The upstream `JetBrains Mono / IBM Plex Sans` pairing requires two new packages;
  Roboto + Roboto Mono is the zero-dependency equivalent and is what `src/theme.ts` ships

### Shell

Sidebar 240px (fixed) + TopBar + KPI status strip + filter bar + primary data table
(sticky header, virtuoso) ↔ right detail panel. No marketing hero, no glassmorphism
(long-running dashboard — blur costs frames), no BEM/bento card walls.

### Motion

300–450ms, `ease-out` on enter / `ease-in` on exit / `linear` for progress.
All non-essential motion must short-circuit on `prefers-reduced-motion: reduce`.

### Forbidden here

Emoji icons · glassmorphism · large drop shadows · fixed `height: 100vh` on `main`
(mobile URL-bar jump) · hardcoded hex in components (use theme tokens) · `<a>` wrappers
around `ListItemButton` (use `component={Link}` + `selected`).

---

## P1 Implementation Notes (as shipped)

- **KPI strip = filter control.** `DownloadsToolbar.tsx` renders 全部 / 进行中 / 等待 / 完成 /
  错误 as `ButtonBase` tiles with `aria-pressed`; the counter colour shifts by one step
  (dark → `tone.light`, light → `tone.dark`) so the label clears 4.5:1 on the translucent
  tile tint.
- **Status semantics live in `utils.ts`**: `isCompleted` / `isErrored` / `isTerminal` /
  `statusKind` / `statusLabel` / `downloadTitle`. Components must not re-derive these.
- **Status chips are tinted, not filled** (`StatusChip.tsx`). MUI's filled chip pairs
  `palette[tone].main` with `contrastText`, which cannot pass 4.5:1 for every tone in both
  modes — e.g. white on `#EF4444` is 3.76:1.
- **Dark `error` is `#F87171`**, not `#EF4444`: red-500 only reaches 4.16:1 as text on
  `#1B2336`.
- **Every progress bar carries `aria-label="下载进度 N%"`** (`aria-progressbar-name`).
- **Terminal rows show `—` for speed**; a completed row's last speed is stale data.
- **Shell**: permanent 240px sidebar on ≥600px (collapsible to a 72px icon rail with labels
  faded, never clipped), temporary drawer below 600px — the rail was eating 18% of a 390px
  viewport.
- Audit status: axe-core 0 violations on all five routes in both modes.

### Accent colours

`palette.primary` is the user-selected accent (`settings.accent`), so it is also used as **text**
(text buttons, focused labels) and as a 1px indicator — every value must clear 4.5:1 against its
own surface (light: `#FFFFFF`, dark: `#1B2336`). That rules out MUI's lighter ramps
(`amber[800]` 2.28:1 on white, `deepOrange[700]` 3.9:1, `purple[300]` 4.4:1 on dark paper).

| Accent | Label | Light | Dark |
|---|---|---|---|
| `default` | 默认蓝 | `blue 700` | `blue 300` |
| `red` | 红 | `red 700` | `red 300` |
| `orange` | 橙 | `deepOrange 900` | `deepOrange 300` |
| `amber` | 金 | `#B45309` | `amber 300` |
| `green` | 绿 | `green 800` | `green 300` |
| `teal` | 青 | `teal 700` | `teal 300` |
| `purple` | 紫 | `purple 600` | `purple 200` |
| `pink` | 粉 | `pink 600` | `pink 300` |

Source of truth: `accentPalette` in `frontend/src/utils.ts`, labels in
`accentLabels` (`atoms/settings.ts`). Verified with axe-core: 8 accents × 2 modes on the
settings route, 0 violations.

### Primary action and the app bar

- **No hover-only interaction for anything important.** The previous SpeedDial hid 新下载 behind
  hover; the popup collapsed whenever the pointer left the corner, so a high-frequency action
  was two steps + a precise drag away (guide: *Hover vs Tap*, severity High).
- 新建下载 is now a contained `Button` at the trailing edge of the app bar (icon-only `+` below
  600px): one click, fixed position, keyboard reachable, available on every route.
- Secondary actions (视图切换 / 模板编辑器 / 打包下载 / 清除已完成 / 全部中止) are real menu items
  with icons and text inside a `⋮` overflow menu — no tooltip-only labels.
- 全部中止 asks for confirmation (guide: *Confirmation Dialogs*, severity High); the other menu
  actions give a toast on completion (guide: *Success Feedback*).
- The theme picker left the sidebar nav list (it read as a destination and cycled blindly) and
  became an app-bar icon + menu with the current choice marked `selected`.
- Anything rendering a dialog that reads async atoms must sit inside `<Suspense>`; without it
  React 19 surfaces "async/await is not yet supported in Client Components".

### Multi-URL input

`下载` accepts a list: one URL per line, blank lines / `#` comments / repeats dropped by
`normalizeUrls()` in `DownloadDialog.tsx`. The field shows the resolved count before submit, the
requests are issued sequentially (backend `queue_size`), and the batch reports once
(`已提交 N 个下载`). `Ctrl/⌘ + Enter` submits. Format selection stays single-URL and says so.

Every `Dialog` must carry `aria-labelledby` pointing at its title (`aria-dialog-name`); MUI does
not wire it up for you, including for full-screen dialogs with a custom AppBar title.

Known axe note: an open `Menu` renders through a portal on `document.body`, so the *best-practice*
`region` rule fires while it is open. WCAG-tagged rules (`wcag2a/2aa/21aa`) stay at 0 violations.
