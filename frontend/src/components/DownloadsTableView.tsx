import DeleteIcon from '@mui/icons-material/Delete'
import DownloadIcon from '@mui/icons-material/Download'
import DownloadDoneIcon from '@mui/icons-material/DownloadDone'
import ErrorIcon from '@mui/icons-material/Error'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import SmartDisplayIcon from '@mui/icons-material/SmartDisplay'
import StopCircleIcon from '@mui/icons-material/StopCircle'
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
import { activeDownloadsState } from '../atoms/downloads'
import { serverURL } from '../atoms/settings'
import { useRPC } from '../hooks/useRPC'
import { ProcessStatus, RPCResult } from '../types'
import { base64URLEncode, ellipsis, formatSize, formatSpeedMiB } from "../utils"
import { useAtomValue } from 'jotai'

const columns = [
  {
    width: 8,
    label: '状态',
    dataKey: 'status',
    numeric: false,
  },
  {
    width: 500,
    label: '标题',
    dataKey: 'title',
    numeric: false,
  },
  {
    width: 50,
    label: '速度',
    dataKey: 'speed',
    numeric: true,
  },
  {
    width: 150,
    label: '进度',
    dataKey: 'progress',
    numeric: true,
  },
  {
    width: 80,
    label: '大小',
    dataKey: 'size',
    numeric: true,
  },
  {
    width: 100,
    label: '添加时间',
    dataKey: 'addedon',
    numeric: true,
  },
  {
    width: 80,
    label: '操作',
    dataKey: 'actions',
    numeric: true,
  },
] as const

function LinearProgressWithLabel(props: LinearProgressProps & { value: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <Box sx={{ width: '100%', mr: 1 }}>
        <LinearProgress variant="determinate" {...props} />
      </Box>
      <Box sx={{ minWidth: 35 }}>
        <Typography variant="body2" color="text.secondary">{`${Math.round(
          props.value,
        )}%`}</Typography>
      </Box>
    </Box>
  )
}

const VirtuosoTableComponents: TableComponents<RPCResult> = {
  Scroller: forwardRef<HTMLDivElement>((props, ref) => (
    <TableContainer {...props} ref={ref} />
  )),
  Table: (props) => (
    <Table {...props} sx={{ borderCollapse: 'separate', tableLayout: 'fixed', mt: 2 }} size='small' />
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
          align={column.numeric || false ? 'right' : 'left'}
          style={{ width: column.width }}
        >
          {column.label}
        </TableCell>
      ))}
    </TableRow>
  )
}

const DownloadsTableView: React.FC = () => {
  const downloads = useAtomValue(activeDownloadsState)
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

  const stop = (r: RPCResult) => r.progress.process_status === ProcessStatus.COMPLETED
      || r.progress.process_status === ProcessStatus.ERRORED
    ? client.clear(r.id)
    : client.kill(r.id)

  function rowContent(_index: number, download: RPCResult) {
    const status = download.progress.process_status
    const errored = status === ProcessStatus.ERRORED
    const completed = status === ProcessStatus.COMPLETED || download.progress.percentage === '-1'
    const title = download.info.title || download.info.url || '未知标题'
    const errorMessage = download.progress.error ?? '未知错误'

    return (
      <>
        <TableCell>
          {errored
            ? <Tooltip title={errorMessage}><ErrorIcon color="error" /></Tooltip>
            : completed
              ? <DownloadDoneIcon color="primary" />
              : <DownloadIcon color="primary" />
          }
        </TableCell>
        <TableCell>
          <Tooltip title={title}>
            <span>{ellipsis(title, 100)}</span>
          </Tooltip>
        </TableCell>
        <TableCell align="right">{formatSpeedMiB(download.progress.speed)}</TableCell>
        <TableCell align="right">
          {errored
            ? <Tooltip title={errorMessage}>
                <Typography variant="body2" color="error">{ellipsis(errorMessage, 40)}</Typography>
              </Tooltip>
            : <LinearProgressWithLabel
                sx={{ height: '16px' }}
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
        <TableCell align="right">
          {download.info.created_at && download.info.created_at !== '0001-01-01T00:00:00Z'
            ? new Date(download.info.created_at).toLocaleString()
            : ''}
        </TableCell>
        <TableCell align="right">
          <ButtonGroup>
            <IconButton
              size="small"
              onClick={() => stop(download)}
            >
              {completed || errored ? <DeleteIcon /> : <StopCircleIcon />}

            </IconButton>
            {completed && download.output.savedFilePath &&
              <>
                <IconButton
                  size="small"
                  onClick={() => viewFile(download.output.savedFilePath)}
                >
                  <SmartDisplayIcon />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={() => downloadFile(download.output.savedFilePath)}
                >
                  <FileDownloadIcon />
                </IconButton>
              </>
            }
          </ButtonGroup>
        </TableCell>
      </>
    )
  }

  return (
    <Box style={{ height: downloads.length === 0 ? '0vh' : '80vh', width: '100%' }}>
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