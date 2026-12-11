import CloudDownloadIcon from '@mui/icons-material/CloudDownload'
import { Box, Typography } from '@mui/material'
import { activeDownloadsState } from '../atoms/downloads'
import { useAtomValue } from 'jotai'

export default function Splash() {
  const activeDownloads = useAtomValue(activeDownloadsState)

  if (activeDownloads.length !== 0) {
    return null
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        gap: 1.5,
        color: 'text.secondary',
      }}
    >
      <CloudDownloadIcon sx={{ fontSize: 72, opacity: 0.5 }} aria-hidden="true" />
      <Typography variant="h6" component="h2" color="text.secondary" fontWeight={500}>
        没有正在进行的下载
      </Typography>
      <Typography variant="body2" color="text.secondary">
        点右下角的 + 开始一次下载
      </Typography>
    </Box>
  )
}
