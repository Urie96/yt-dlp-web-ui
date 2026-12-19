import SmartDisplayIcon from '@mui/icons-material/SmartDisplay'
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  CardMedia,
  Chip,
  IconButton,
  LinearProgress,
  Stack,
  Tooltip,
  Typography
} from '@mui/material'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useState } from 'react'
import { serverURL } from '../atoms/settings'
import { ProcessStatus, RPCResult } from '../types'
import {
  base64URLEncode,
  downloadTitle,
  ellipsis,
  formatSize,
  formatSpeedMiB,
  isCompleted as isCompletedDownload,
  isErrored as isErroredDownload,
  statusLabel
} from '../utils'
import ResolutionBadge from './ResolutionBadge'
import StatusChip from './StatusChip'
import ClearIcon from '@mui/icons-material/Clear'
import StopCircleIcon from '@mui/icons-material/StopCircle'
import OpenInBrowserIcon from '@mui/icons-material/OpenInBrowser'
import SaveAltIcon from '@mui/icons-material/SaveAlt'
import ReplayIcon from '@mui/icons-material/Replay'

type Props = {
  download: RPCResult
  onStop: () => void
  onRetry: () => void
  onCopy: () => void
}

const DownloadCard: React.FC<Props> = ({ download, onStop, onRetry, onCopy }) => {
  const serverAddr = useAtomValue(serverURL)

  const isCompleted = () => isCompletedDownload(download)
  const isErrored = isErroredDownload(download)

  const [thumbnailFailed, setThumbnailFailed] = useState(false)

  useEffect(() => {
    setThumbnailFailed(false)
  }, [
    download.id,
    download.info.thumbnail,
    download.output.savedFilePath,
    download.progress.process_status,
  ])

  const percentageToNumber = useCallback(
    () => isCompleted()
      ? 100
      : Number((download.progress.percentage || '0').replace('%', '')) || 0,
    [download.progress.percentage, isCompleted]
  )

  const title = downloadTitle(download)
  const errorMessage = download.progress.error ?? '未知错误'

  // The remote CDN URL is signed and expires; the backend caches it and can
  // fall back to a frame extracted from the completed video file.
  const hasThumbnail = !thumbnailFailed &&
    (download.info.thumbnail !== '' ||
      (isCompleted() && Boolean(download.output.savedFilePath)))
  const thumbnailSrc = `${serverAddr}/api/v1/thumbnails/${encodeURIComponent(download.id)}`

  const viewFile = (path: string) => {
    const encoded = base64URLEncode(path)
    window.open(`${serverAddr}/filebrowser/v/${encoded}`)
  }

  const downloadFile = (path: string) => {
    const encoded = base64URLEncode(path)
    window.open(`${serverAddr}/filebrowser/d/${encoded}`)
  }

  return (
    <Card>
      <CardActionArea
        onClick={() => {
          navigator.clipboard.writeText(download.info.url)
          onCopy()
        }}
        aria-label={`复制「${title}」的源链接`}
      >
        {hasThumbnail ?
          <CardMedia
            component="img"
            image={thumbnailSrc}
            alt=""
            onError={() => setThumbnailFailed(true)}
            sx={{
              aspectRatio: '16 / 9',
              width: '100%',
              maxHeight: 240,
              objectFit: 'cover',
              display: 'block',
            }}
          /> :
          // No thumbnail: keep the same footprint as the image so the grid
          // never reflows, but stay flat instead of pulsing forever.
          <Box
            sx={{
              height: 120,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'action.hover',
            }}
          >
            <SmartDisplayIcon
              sx={{ fontSize: 32, color: 'text.secondary', opacity: 0.5 }}
              aria-hidden="true"
            />
          </Box>
        }
        {download.progress.percentage || isErrored ?
          <LinearProgress
            variant="determinate"
            value={percentageToNumber()}
            color={isErrored ? 'error' : isCompleted() ? 'success' : 'primary'}
            aria-label={`下载进度 ${Math.round(percentageToNumber())}%`}
          /> :
          null
        }
        <CardContent>
          <Typography gutterBottom variant="h6" component="div">
            {ellipsis(title, 100)}
          </Typography>
          <Stack direction="row" spacing={0.5} py={1} alignItems="center" flexWrap="wrap">
            <StatusChip download={download} />
            {isErrored
              ? <Typography variant="body2" color="error">
                  {ellipsis(errorMessage, 60)}
                </Typography>
              : <>
                  <Typography>
                    {!isCompleted() ? download.progress.percentage : ''}
                  </Typography>
                  <Typography>
                    &nbsp;
                    {!isCompleted() ? formatSpeedMiB(download.progress.speed) : ''}
                  </Typography>
                </>
            }
            <Typography sx={{ whiteSpace: 'nowrap' }}>
              {formatSize(download.info.filesize_approx ?? 0)}
            </Typography>
            <ResolutionBadge resolution={download.info.resolution} />
          </Stack>
        </CardContent>
      </CardActionArea>
      <CardActions>
        {isErrored &&
          <Tooltip title="重试下载">
            <IconButton
              onClick={onRetry}
              aria-label={`重试「${title}」的下载`}
            >
              <ReplayIcon />
            </IconButton>
          </Tooltip>
        }
        {isCompleted() || isErrored ?
          <Tooltip title="从列表中清除">
            <IconButton
              onClick={onStop}
              aria-label={`从列表中清除「${title}」`}
            >
              <ClearIcon />
            </IconButton>
          </Tooltip>
          :
          <Tooltip title="停止此下载">
            <IconButton
              onClick={onStop}
              aria-label={`停止「${title}」的下载`}
            >
              <StopCircleIcon />
            </IconButton>
          </Tooltip>
        }
        {isCompleted() && download.output.savedFilePath &&
          <>
            <Tooltip title="下载此文件">
              <IconButton
                onClick={() => downloadFile(download.output.savedFilePath)}
                aria-label={`下载「${title}」的文件`}
              >
                <SaveAltIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="在新标签页中打开">
              <IconButton
                onClick={() => viewFile(download.output.savedFilePath)}
                aria-label={`在新标签页打开「${title}」`}
              >
                <OpenInBrowserIcon />
              </IconButton>
            </Tooltip>
          </>
        }
      </CardActions>
    </Card>
  )
}

export default DownloadCard