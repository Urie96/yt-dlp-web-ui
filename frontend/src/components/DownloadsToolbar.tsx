import SearchIcon from '@mui/icons-material/Search'
import {
  Box,
  ButtonBase,
  InputAdornment,
  Paper,
  TextField,
  Typography,
  alpha,
  useTheme
} from '@mui/material'
import { useAtom, useAtomValue } from 'jotai'
import {
  DownloadFilter,
  activeDownloadsState,
  downloadCountsState,
  downloadFilterState,
  downloadSearchState
} from '../atoms/downloads'

type FilterDescriptor = {
  value: DownloadFilter
  label: string
  /** Palette token used for the active underline; `all` stays neutral. */
  tone?: 'success' | 'info' | 'warning' | 'error'
}

const filters: FilterDescriptor[] = [
  { value: 'all', label: '全部' },
  { value: 'downloading', label: '进行中', tone: 'info' },
  { value: 'pending', label: '等待', tone: 'warning' },
  { value: 'completed', label: '完成', tone: 'success' },
  { value: 'error', label: '错误', tone: 'error' },
]

/**
 * KPI strip doubling as the primary filter control: the counter you want to
 * look at is also the click target for narrowing the list.
 */
const DownloadsToolbar: React.FC = () => {
  const theme = useTheme()
  const [filter, setFilter] = useAtom(downloadFilterState)
  const [search, setSearch] = useAtom(downloadSearchState)
  const counts = useAtomValue(downloadCountsState)
  const downloads = useAtomValue(activeDownloadsState)

  // Nothing to summarise yet — Splash owns the empty state.
  if (downloads.length === 0) return null

  return (
    <Paper
      component="section"
      aria-label="下载概览与筛选"
      sx={{
        display: 'flex',
        alignItems: 'stretch',
        gap: { xs: 0, md: 2 },
        flexDirection: { xs: 'column', md: 'row' },
        mb: 2,
        overflow: 'hidden',
      }}
    >
      <Box
        role="group"
        aria-label="按状态筛选"
        sx={{
          display: 'flex',
          flexGrow: 1,
          overflowX: 'auto',
        }}
      >
        {filters.map(({ value, label, tone }) => {
          const selected = filter === value
          const accent = tone ? theme.palette[tone].main : theme.palette.text.primary
          // The tile tint is a translucent overlay, so the counter needs a
          // slightly shifted tone to stay above 4.5:1 on top of it.
          const countColor = tone
            ? theme.palette.mode === 'dark'
              ? theme.palette[tone].light
              : theme.palette[tone].dark
            : theme.palette.text.primary
          const count = counts[value]

          return (
            <ButtonBase
              key={value}
              onClick={() => setFilter(value)}
              aria-pressed={selected}
              aria-label={`${label}：${count} 个下载`}
              sx={{
                flex: { xs: '0 0 auto', md: '1 1 0' },
                minWidth: { xs: 88, md: 0 },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'center',
                gap: 0.25,
                px: 2,
                py: 1.25,
                borderBottom: '2px solid',
                borderColor: selected ? accent : 'transparent',
                backgroundColor: selected ? alpha(accent, 0.08) : 'transparent',
                transition: 'background-color 200ms ease-out, border-color 200ms ease-out',
                '&:hover': {
                  backgroundColor: alpha(accent, 0.06),
                },
              }}
            >
              <Typography
                variant="overline"
                sx={{ color: 'text.secondary', lineHeight: 1, whiteSpace: 'nowrap' }}
              >
                {label}
              </Typography>
              <Typography
                variant="h5"
                component="span"
                sx={{
                  fontVariantNumeric: 'tabular-nums',
                  color: count === 0 ? 'text.secondary' : countColor,
                  lineHeight: 1.2,
                }}
              >
                {count}
              </Typography>
            </ButtonBase>
          )
        })}
      </Box>
      <Box sx={{ p: { xs: 1.5, md: 1 }, display: 'flex', alignItems: 'center' }}>
        <TextField
          size="small"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索标题或 URL"
          inputProps={{ 'aria-label': '搜索下载标题或 URL' }}
          sx={{ width: { xs: '100%', md: 240 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Box>
    </Paper>
  )
}

export default DownloadsToolbar
