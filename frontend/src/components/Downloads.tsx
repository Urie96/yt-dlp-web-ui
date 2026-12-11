import { Box, Button, CircularProgress, Typography } from '@mui/material'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect } from 'react'
import {
  activeDownloadsState,
  downloadFilterState,
  downloadSearchState,
  filteredDownloadsState,
  loadingDownloadsState
} from '../atoms/downloads'
import { listViewState } from '../atoms/settings'
import { loadingAtom } from '../atoms/ui'
import DownloadsGridView from './DownloadsGridView'
import DownloadsTableView from './DownloadsTableView'

const NoFilterMatch: React.FC = () => {
  const setFilter = useSetAtom(downloadFilterState)
  const setSearch = useSetAtom(downloadSearchState)

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.5,
        py: 8,
        color: 'text.secondary',
      }}
    >
      <Typography variant="h6" fontWeight={500}>
        没有匹配的下载
      </Typography>
      <Typography variant="body2">当前筛选条件过滤掉了全部下载</Typography>
      <Button
        size="small"
        onClick={() => {
          setFilter('all')
          setSearch('')
        }}
      >
        清除筛选
      </Button>
    </Box>
  )
}

const Downloads: React.FC = () => {
  const tableView = useAtomValue(listViewState)
  const loadingDownloads = useAtomValue(loadingDownloadsState)
  const total = useAtomValue(activeDownloadsState).length
  const filtered = useAtomValue(filteredDownloadsState).length
  const setIsLoading = useSetAtom(loadingAtom)

  // Clear the action backdrop once the first snapshot (or the next one) lands.
  useEffect(() => {
    if (!loadingDownloads) {
      setIsLoading(false)
    }
  }, [loadingDownloads, setIsLoading])

  // Never block the whole UI while waiting for the first RPC snapshot: if the
  // backend is unreachable the user must still be able to open the settings.
  if (loadingDownloads) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (total > 0 && filtered === 0) return <NoFilterMatch />

  if (tableView) return <DownloadsTableView />

  return <DownloadsGridView />
}

export default Downloads
