import {
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  CardMedia,
  Chip,
  IconButton,
  LinearProgress,
  Skeleton,
  Stack,
  Tooltip,
  Typography
} from '@mui/material'
import { useAtomValue } from 'jotai'
import { useCallback } from 'react'
import { serverURL } from '../atoms/settings'
import { ProcessStatus, RPCResult } from '../types'
import { base64URLEncode, ellipsis, formatSize, formatSpeedMiB, mapProcessStatus } from '../utils'
import ResolutionBadge from './ResolutionBadge'
import ClearIcon from '@mui/icons-material/Clear'
import StopCircleIcon from '@mui/icons-material/StopCircle'
import OpenInBrowserIcon from '@mui/icons-material/OpenInBrowser'
import SaveAltIcon from '@mui/icons-material/SaveAlt'

type Props = {
  download: RPCResult
  onStop: () => void
  onCopy: () => void
}

const DownloadCard: React.FC<Props> = ({ download, onStop, onCopy }) => {
  const serverAddr = useAtomValue(serverURL)

  const isCompleted = useCallback(
    () => download.progress.process_status === ProcessStatus.COMPLETED
      || download.progress.percentage === '-1',
    [download.progress.process_status, download.progress.percentage]
  )

  const isErrored = download.progress.process_status === ProcessStatus.ERRORED

  const percentageToNumber = useCallback(
    () => isCompleted()
      ? 100
      : Number((download.progress.percentage || '0').replace('%', '')) || 0,
    [download.progress.percentage, isCompleted]
  )

  const title = download.info.title || download.info.url || '未知标题'
  const errorMessage = download.progress.error ?? '未知错误'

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
      <CardActionArea onClick={() => {
        navigator.clipboard.writeText(download.info.url)
        onCopy()
      }}>
        {download.info.thumbnail !== '' ?
          <CardMedia
            component="img"
            height={180}
            image={download.info.thumbnail}
          /> :
          <Skeleton variant="rectangular" height={180} />
        }
        {download.progress.percentage || isErrored ?
          <LinearProgress
            variant="determinate"
            value={percentageToNumber()}
            color={isErrored ? 'error' : isCompleted() ? 'success' : 'primary'}
          /> :
          null
        }
        <CardContent>
          <Typography gutterBottom variant="h6" component="div">
            {ellipsis(title, 100)}
          </Typography>
          <Stack direction="row" spacing={0.5} py={1} alignItems="center">
            <Chip
              label={
                isCompleted()
                  ? 'Completed'
                  : mapProcessStatus(download.progress.process_status)
              }
              color={isErrored ? 'error' : isCompleted() ? 'success' : 'primary'}
              size="small"
            />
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
            <Typography>
              {formatSize(download.info.filesize_approx ?? 0)}
            </Typography>
            <ResolutionBadge resolution={download.info.resolution} />
          </Stack>
        </CardContent>
      </CardActionArea>
      <CardActions>
        {isCompleted() || isErrored ?
          <Tooltip title="从列表中清除">
            <IconButton
              onClick={onStop}
            >
              <ClearIcon />
            </IconButton>
          </Tooltip>
          :
          <Tooltip title="停止此下载">
            <IconButton
              onClick={onStop}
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
              >
                <SaveAltIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="在新标签页中打开">
              <IconButton
                onClick={() => viewFile(download.output.savedFilePath)}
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