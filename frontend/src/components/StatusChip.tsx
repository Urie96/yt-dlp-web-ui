import { Chip, useTheme, alpha } from '@mui/material'
import { RPCResult } from '../types'
import { statusKind, statusLabel } from '../utils'

type Tone = 'success' | 'info' | 'warning' | 'error'

const tones: Record<string, Tone | undefined> = {
  completed: 'success',
  downloading: 'info',
  pending: 'warning',
  error: 'error',
}

/**
 * Tinted status chip.
 *
 * MUI's filled chip pairs `palette[tone].main` with its `contrastText`, which
 * cannot pass 4.5:1 in both modes for every tone. A low-alpha tint plus the
 * shifted tone keeps the label readable on any surface.
 */
const StatusChip: React.FC<{ download: RPCResult }> = ({ download }) => {
  const theme = useTheme()
  const kind = statusKind(download)
  const tone = tones[kind]

  if (!tone) {
    return <Chip label={statusLabel(download)} size="small" variant="outlined" />
  }

  const palette = theme.palette[tone]
  const label = theme.palette.mode === 'dark' ? palette.light : palette.dark

  return (
    <Chip
      label={statusLabel(download)}
      size="small"
      sx={{
        backgroundColor: alpha(palette.main, theme.palette.mode === 'dark' ? 0.18 : 0.12),
        color: label,
        fontWeight: 500,
        '& .MuiChip-label': { px: 1 },
      }}
    />
  )
}

export default StatusChip
