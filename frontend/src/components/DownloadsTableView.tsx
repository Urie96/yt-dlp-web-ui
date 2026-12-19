import DeleteIcon from '@mui/icons-material/Delete'
import ErrorIcon from '@mui/icons-material/Error'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty'
import SmartDisplayIcon from '@mui/icons-material/SmartDisplay'
import StopCircleIcon from '@mui/icons-material/StopCircle'
import ReplayIcon from '@mui/icons-material/Replay'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import {
  Box,
  ButtonGroup,
  IconButton,
  LinearProgress,
  LinearProgressProps,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography
} from "@mui/material"
import { forwardRef } from 'react'
import { TableComponents, TableVirtuoso } from 'react-virtuoso'
import { filteredDownloadsState } from '../atoms/downloads'
import { serverURL } from '../atoms/settings'
import { useRPC } from '../hooks/useRPC'
import { monoFontFamily } from '../theme'
import { ProcessStatus, RPCResult } from '../types'
import {
  base64URLEncode,
  downloadTitle,
  ellipsis,
  formatSize,
  formatSpeedMiB,
  isCompleted,
  isErrored,
  isTerminal,
  statusKind
} from "../utils"
import { useAtomValue } from 'jotai'

/**
 * `width` is a fixed px hint; the title stays elastic so the table never
 * needs a per-breakpoint column set. Everything below `minWidth` scrolls
 * horizontally instead of squashing cells into unreadable slivers.
 */
const columns = [
  { width: 56, label: '状态', dataKey: 'status', numeric: false },
  { width: 'auto', label: '标题', dataKey: 'title', numeric: false },
  { width: 120, label: '速度', dataKey: 'speed', numeric: true },
  { width: 220, label: '进度', dataKey: 'progress', numeric: true },
  { width: 104, label: '大小', dataKey: 'size', numeric: true },
  { width: 168, label: '添加时间', dataKey: 'addedon', numeric: true },
  { width: 132, label: '操作', dataKey: 'actions', numeric: true },
] as const

const tableMinWidth = 900

function LinearProgressWithLabel(props: LinearProgressProps & { value: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box sx={{ flexGrow: 1, minWidth: 60 }}>
        <LinearProgress
          variant="determinate"
          {...props}
          aria-label={`下载进度 ${Math.round(props.value)}%`}
        />
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ minWidth: 34, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
      >
        {`${Math.round(props.value)}%`}
      </Typography>
    </Box>
  )
}

const StatusIcon: React.FC<{ download: RPCResult }> = ({ download }) => {
  const errorMessage = download.progress.error ?? '未知错误'

  switch (statusKind(download)) {
    case 'error':
      return (
        <Tooltip title={errorMessage}>
          <ErrorIcon color="error" fontSize="small" aria-label="下载失败" />
        </Tooltip>
      )
    case 'completed':
      return <TaskAltIcon color="success" fontSize="small" aria-label="已完成" />
    case 'pending':
      return (
        <Tooltip title="排队中">
          <HourglassEmptyIcon sx={{ color: 'text.secondary' }} fontSize="small" aria-label="等待中" />
        </Tooltip>
      )
    default:
      return (
        <Tooltip title="下载中">
          <StopCircleIcon color="info" fontSize="small" aria-label="下载中" />
        </Tooltip>
      )
  }
}

const VirtuosoTableComponents: TableComponents<RPCResult> = {
  Scroller: forwardRef<HTMLDivElement>((props, ref) => (
    <TableContainer {...props} ref={ref} sx={{ overflowX: 'auto' }} />
  )),
  Table: (props) => (
    <Table
      {...props}
      sx={{ borderCollapse: 'separate', tableLayout: 'fixed', minWidth: tableMinWidth }}
      size='small'
    />
  ),
  TableHead,
  TableRow: ({ item: _item, ...props }) => <TableRow {...props} />,
  TableBody: forwardRef<HTMLTableSectionElement>((props, ref) => (
    <TableBody {...props} ref={ref} />
  )),
}

function fixedHeaderContent() {
  return (
    <TableRow>
      {columns.map((column) => (
        <TableCell
          key={column.dataKey}
          variant="head"
          align={column.numeric ? 'right' : 'left'}
          style={{ width: column.width }}
        >
          {column.label}
        </TableCell>
      ))}
    </TableRow>
  )
}

const DownloadsTableView: React.FC = () => {
  const downloads = useAtomValue(filteredDownloadsState)
  const serverAddr = useAtomValue(serverURL)
  const { client } = useRPC()

  const viewFile = (path: string) => {
    const encoded = base64URLEncode(path)
    window.open(`${serverAddr}/filebrowser/v/${encoded}`)
  }

  const downloadFile = (path: string) => {
    const encoded = base64URLEncode(path)
    window.open(`${serverAddr}/filebrowser/d/${encoded}`)
  }

  const stop = (r: RPCResult) => isCompleted(r) || isErrored(r)
    ? client.clear(r.id)
    : client.kill(r.id)

  function rowContent(_index: number, download: RPCResult) {
    const status = download.progress.process_status
    const errored = isErrored(download)
    const completed = isCompleted(download)
    const title = downloadTitle(download)
    const errorMessage = download.progress.error ?? '未知错误'

    return (
      <>
        <TableCell>
          <StatusIcon download={download} />
        </TableCell>
        <TableCell>
          {/* describeChild keeps MUI from putting aria-label on a plain span. */}
          <Tooltip title={title} describeChild>
            <span>{ellipsis(title, 100)}</span>
          </Tooltip>
        </TableCell>
        <TableCell align="right" sx={{ fontFamily: monoFontFamily }}>
          {/* Terminal rows keep a stale last speed; showing it would be a lie. */}
          {statusKind(download) === 'pending' || isTerminal(download)
            ? '—'
            : formatSpeedMiB(download.progress.speed)}
        </TableCell>
        <TableCell align="right">
          {errored
            ? <Tooltip title={errorMessage} describeChild>
                <Typography
                  variant="body2"
                  color="error"
                  noWrap
                  sx={{ display: 'block', maxWidth: '100%' }}
                >
                  {ellipsis(errorMessage, 40)}
                </Typography>
              </Tooltip>
            : <LinearProgressWithLabel
                value={
                  completed
                    ? 100
                    : Number(download.progress.percentage.replace('%', '')) || 0
                }
                variant={status === ProcessStatus.PENDING ? 'indeterminate' : 'determinate'}
                color={completed ? 'success' : 'primary'}
              />
          }
        </TableCell>
        <TableCell align="right">{formatSize(download.info.filesize_approx ?? 0)}</TableCell>
        <TableCell align="right" sx={{ color: 'text.secondary' }}>
          {download.info.created_at && download.info.created_at !== '0001-01-01T00:00:00Z'
            ? new Date(download.info.created_at).toLocaleString()
            : ''}
        </TableCell>
        <TableCell align="right">
          <ButtonGroup>
            {errored &&
              <Tooltip title="重试下载">
                <IconButton
                  size="small"
                  onClick={() => client.retry(download.id)}
                  aria-label={`重试「${title}」的下载`}
                >
                  <ReplayIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            }
            <Tooltip title={completed || errored ? '清除记录' : '中止下载'}>
              <IconButton
                size="small"
                onClick={() => stop(download)}
                aria-label={completed || errored ? `清除「${title}」的下载记录` : `中止「${title}」的下载`}
              >
                {completed || errored ? <DeleteIcon fontSize="small" /> : <StopCircleIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            {completed && download.output.savedFilePath &&
              <>
                <Tooltip title="在浏览器中播放">
                  <IconButton
                    size="small"
                    onClick={() => viewFile(download.output.savedFilePath)}
                    aria-label={`在浏览器中播放「${title}」`}
                  >
                    <SmartDisplayIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="下载文件">
                  <IconButton
                    size="small"
                    onClick={() => downloadFile(download.output.savedFilePath)}
                    aria-label={`下载「${title}」的文件`}
                  >
                    <FileDownloadIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            }
          </ButtonGroup>
        </TableCell>
      </>
    )
  }

  return (
    <Box sx={{ height: downloads.length === 0 ? 0 : { xs: '60vh', md: '70vh' }, width: '100%' }}>
      <TableVirtuoso
        hidden={downloads.length === 0}
        data={downloads}
        components={VirtuosoTableComponents}
        fixedHeaderContent={fixedHeaderContent}
        itemContent={rowContent}
      />
    </Box>
  )
}

export default DownloadsTableView
