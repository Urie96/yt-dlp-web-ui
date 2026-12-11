import { createTheme, Theme } from '@mui/material/styles'
import { Accent, ThemeNarrowed } from './atoms/settings'
import { getAccentValue } from './utils'

/**
 * Monospace stack. Used for anything that benefits from vertical alignment:
 * speed/size/progress numbers, URLs, log lines, IDs.
 */
export const monoFontFamily = '"Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace'

interface SurfaceTokens {
  background: string
  paper: string
  muted: string
  foreground: string
  mutedForeground: string
  border: string
  success: string
  info: string
  warning: string
  error: string
  ring: string
}

/**
 * Neutral surface layer. The accent colour is user-selectable and therefore
 * lives in `palette.primary` — never here.
 */
export const surfaceTokens: Record<ThemeNarrowed, SurfaceTokens> = {
  dark: {
    background: '#0F172A',
    paper: '#1B2336',
    muted: '#272F42',
    foreground: '#F8FAFC',
    mutedForeground: '#94A3B8',
    border: 'rgba(241, 245, 249, 0.10)',
    success: '#22C55E',
    info: '#38BDF8',
    warning: '#F59E0B',
    // #EF4444 sits at 4.16:1 on our dark surfaces; red-400 clears 4.5:1.
    error: '#F87171',
    ring: '#FFFFFF',
  },
  light: {
    background: '#F8FAFC',
    paper: '#FFFFFF',
    muted: '#F1F5F9',
    foreground: '#0F172A',
    // #64748B only reaches ~4.3:1 on the muted surface (table head, tile
    // tint), so light mode uses slate-600 for secondary text.
    mutedForeground: '#475569',
    border: '#E2E8F0',
    // #22C55E only reaches ~3.1:1 on white, so light mode drops to a darker green.
    success: '#15803D',
    info: '#0284C7',
    warning: '#B45309',
    error: '#DC2626',
    ring: '#1E293B',
  },
}

export function makeTheme(mode: ThemeNarrowed, accent: Accent): Theme {
  const t = surfaceTokens[mode]

  return createTheme({
    palette: {
      mode,
      primary: { main: getAccentValue(accent, mode) },
      background: { default: t.background, paper: t.paper },
      text: { primary: t.foreground, secondary: t.mutedForeground },
      divider: t.border,
      success: { main: t.success, contrastText: mode === 'dark' ? '#0F172A' : '#FFFFFF' },
      info: { main: t.info, contrastText: mode === 'dark' ? '#0F172A' : '#FFFFFF' },
      warning: { main: t.warning, contrastText: mode === 'dark' ? '#0F172A' : '#FFFFFF' },
      error: { main: t.error, contrastText: '#FFFFFF' },
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: '"Roboto", system-ui, -apple-system, "Segoe UI", sans-serif',
      fontSize: 14,
      h1: { fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.01em' },
      h2: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' },
      h3: { fontSize: '1.125rem', fontWeight: 600 },
      h4: { fontSize: '1rem', fontWeight: 600 },
      h5: { fontSize: '0.9375rem', fontWeight: 600 },
      h6: { fontSize: '1rem', fontWeight: 600 },
      subtitle1: { fontSize: '0.9375rem', fontWeight: 500 },
      subtitle2: { fontSize: '0.8125rem', fontWeight: 500 },
      body1: { fontSize: '0.875rem', lineHeight: 1.5 },
      body2: { fontSize: '0.8125rem', lineHeight: 1.45 },
      caption: { fontSize: '0.75rem', lineHeight: 1.4 },
      overline: { fontSize: '0.6875rem', letterSpacing: '0.08em', fontWeight: 500 },
      button: { textTransform: 'none', fontWeight: 500, fontSize: '0.8125rem' },
    },
    transitions: {
      duration: { shortest: 150, shorter: 200, short: 250, standard: 300, complex: 375, enteringScreen: 250, leavingScreen: 200 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.background,
            color: t.foreground,
            WebkitFontSmoothing: 'antialiased',
          },
          // Visible keyboard focus everywhere.
          '*:focus-visible': {
            outline: `2px solid ${t.ring}`,
            outlineOffset: 2,
          },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationIterationCount: '1 !important',
              transitionDuration: '0.01ms !important',
              scrollBehavior: 'auto !important',
            },
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: `1px solid ${t.border}`,
          },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
        styleOverrides: {
          root: {
            backgroundColor: t.paper,
            backgroundImage: 'none',
            color: t.foreground,
            borderBottom: `1px solid ${t.border}`,
            boxShadow: 'none',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: t.paper,
            backgroundImage: 'none',
            borderRight: `1px solid ${t.border}`,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: { border: `1px solid ${t.border}`, transition: 'border-color 200ms ease-out' },
        },
      },
      MuiCardActionArea: {
        styleOverrides: {
          root: { transition: 'background-color 200ms ease-out' },
        },
      },
      MuiTableContainer: {
        styleOverrides: {
          root: { border: `1px solid ${t.border}`, borderRadius: 8 },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-root': {
              backgroundColor: t.muted,
              color: t.mutedForeground,
              fontSize: '0.75rem',
              fontWeight: 500,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              borderBottom: `1px solid ${t.border}`,
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${t.border}`,
            fontVariantNumeric: 'tabular-nums',
            padding: '8px 12px',
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: 'background-color 200ms ease-out',
            '&:hover': { backgroundColor: t.muted },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            marginBottom: 2,
            borderLeft: '3px solid transparent',
            transition: 'background-color 200ms ease-out, border-color 200ms ease-out',
            '&.Mui-selected': {
              backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.06)' : t.muted,
              borderLeftColor: getAccentValue(accent, mode),
              '& .MuiListItemIcon-root': { color: getAccentValue(accent, mode) },
              '&:hover': { backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.09)' : '#E2E8F0' },
            },
          },
        },
      },
      MuiListItemIcon: {
        styleOverrides: {
          root: { minWidth: 36, color: t.mutedForeground },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: { borderRadius: 6 },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          // MUI's default placeholder is 50% of the text colour, which lands
          // under 4.5:1 on our surfaces — placeholders are text, so they need
          // to pass too.
          input: {
            '&::placeholder': {
              color: t.mutedForeground,
              opacity: 1,
            },
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: { color: t.mutedForeground },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { height: 6, borderRadius: 3, backgroundColor: t.muted },
          bar: { borderRadius: 3 },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontSize: '0.75rem', height: 24, borderRadius: 6 },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { fontSize: '0.75rem', backgroundColor: mode === 'dark' ? '#334155' : '#0F172A' },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { border: `1px solid ${t.border}` },
        },
      },
    },
  })
}
