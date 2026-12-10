import { Box, CircularProgress } from '@mui/material'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { loadingDownloadsState } from '../atoms/downloads'
import { listViewState } from '../atoms/settings'
import { loadingAtom } from '../atoms/ui'
import DownloadsGridView from './DownloadsGridView'
import DownloadsTableView from './DownloadsTableView'

const Downloads: React.FC = () => {
  const tableView = useAtomValue(listViewState)
  const loadingDownloads = useAtomValue(loadingDownloadsState)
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

  if (tableView) return <DownloadsTableView />

  return <DownloadsGridView />
}

export default Downloads
