import {
  Backdrop,
  Box,
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid2,
  IconButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Paper,
  SpeedDial,
  SpeedDialAction,
  SpeedDialIcon,
  Stack,
  Tooltip,
  Typography
} from '@mui/material'

import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline'
import FolderIcon from '@mui/icons-material/Folder'
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile'
import VideoFileIcon from '@mui/icons-material/VideoFile'

import DownloadIcon from '@mui/icons-material/Download'
import { matchW } from 'fp-ts/lib/TaskEither'
import { pipe } from 'fp-ts/lib/function'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { BehaviorSubject, Subject, combineLatestWith, map, share } from 'rxjs'
import { serverURL } from '../atoms/settings'
import { useObservable } from '../hooks/observable'
import { useToast } from '../hooks/toast'
import { ffetch } from '../lib/httpClient'
import { DirectoryEntry } from '../types'
import { base64URLEncode, ellipsis, formatSize } from '../utils'
import { useAtomValue } from 'jotai'


const coverSx = {
  aspectRatio: '16 / 9',
  width: '100%',
  maxHeight: 240,
  bgcolor: 'action.hover',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
} as const

const FileCover: React.FC<{ file: DirectoryEntry; serverAddr: string }> = ({ file, serverAddr }) => {
  const [thumbnailFailed, setThumbnailFailed] = useState(false)

  useEffect(() => {
    setThumbnailFailed(false)
  }, [file.path, file.modTime])

  if (file.isDirectory) {
    return (
      <Box sx={coverSx}>
        <FolderIcon sx={{ fontSize: 56, color: 'text.secondary', opacity: 0.7 }} aria-hidden="true" />
      </Box>
    )
  }

  if (!file.isVideo) {
    return (
      <Box sx={coverSx}>
        <InsertDriveFileIcon sx={{ fontSize: 56, color: 'text.secondary', opacity: 0.7 }} aria-hidden="true" />
      </Box>
    )
  }

  if (thumbnailFailed) {
    return (
      <Box sx={coverSx}>
        <VideoFileIcon sx={{ fontSize: 56, color: 'text.secondary', opacity: 0.7 }} aria-hidden="true" />
      </Box>
    )
  }

  return (
    <Box
      component="img"
      src={`${serverAddr}/filebrowser/t/${base64URLEncode(file.path)}`}
      alt=""
      loading="lazy"
      onError={() => setThumbnailFailed(true)}
      sx={{
        ...coverSx,
        display: 'block',
        objectFit: 'cover',
      }}
    />
  )
}

export default function Downloaded() {
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 })
  const [showMenu, setShowMenu] = useState(false)
  const [currentFile, setCurrentFile] = useState<DirectoryEntry>()

  const serverAddr = useAtomValue(serverURL)
  const { pushMessage } = useToast()

  // There is no login route (and no auth) in this app, so a failed request has
  // to surface in place instead of navigating somewhere that 404s.
  const [loadError, setLoadError] = useState('')

  const [openDialog, setOpenDialog] = useState(false)

  const files$ = useMemo(() => new Subject<DirectoryEntry[]>(), [])
  const selected$ = useMemo(() => new BehaviorSubject<string[]>([]), [])

  const [isPending, startTransition] = useTransition()

  const fetcher = () => pipe(
    ffetch<DirectoryEntry[]>(
      `${serverAddr}/filebrowser/downloaded`,
      {
        method: 'POST',
        body: JSON.stringify({
          subdir: '',
        })
      }
    ),
    matchW(
      (e) => {
        setLoadError(e)
        files$.next([])
      },
      (d) => {
        setLoadError('')
        files$.next(d ?? [])
      },
    )
  )()

  const fetcherSubfolder = (sub: string) => {
    const folders = sub.startsWith('/')
      ? sub.substring(1).split('/')
      : sub.split('/')

    const relpath = folders.length >= 2
      ? folders.slice(-(folders.length - 1)).join('/')
      : folders.pop()

    const _upperLevel = folders.slice(1, -1)
    const upperLevel = _upperLevel.length === 2
      ? ['.', ..._upperLevel].join('/')
      : _upperLevel.join('/')

    const task = ffetch<DirectoryEntry[]>(`${serverAddr}/filebrowser/downloaded`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ subdir: relpath })
    })

    pipe(
      task,
      matchW(
        (l) => {
          pushMessage(l, 'error')
        },
        (r) => files$.next(sub
          ? [{
            isDirectory: true,
            isVideo: false,
            modTime: '',
            name: '..',
            path: upperLevel,
            size: 0,
          }, ...r.filter(f => f.name !== '')]
          : r.filter(f => f.name !== '')
        )
      )
    )()
  }

  const selectable$ = useMemo(() => files$.pipe(
    combineLatestWith(selected$),
    map(([data, selected]) => data.map(x => ({
      ...x,
      selected: selected.includes(x.name)
    }))),
    share()
  ), [])

  const selectable = useObservable(selectable$, [])

  const addSelected = (name: string) => {
    selected$.value.includes(name)
      ? selected$.next(selected$.value.filter(val => val !== name))
      : selected$.next([...selected$.value, name])
  }

  const deleteFile = (entry: DirectoryEntry) => pipe(
    ffetch(`${serverAddr}/filebrowser/delete`, {
      method: 'POST',
      body: JSON.stringify({
        path: entry.path,
      })
    }),
    matchW(
      (l) => pushMessage(l, 'error'),
      (_) => fetcher()
    )
  )()

  const deleteSelected = () => {
    Promise.all(selectable
      .filter(entry => entry.selected)
      .map(deleteFile)
    ).then(fetcher)
  }

  const retry = () => startTransition(() => fetcher())

  useEffect(() => {
    fetcher()
  }, [serverAddr])

  const onFileClick = (path: string) => startTransition(() => {
    const encoded = base64URLEncode(path)

    window.open(`${serverAddr}/filebrowser/v/${encoded}`)
  })

  const downloadFile = (path: string) => startTransition(() => {
    const encoded = base64URLEncode(path)

    window.open(`${serverAddr}/filebrowser/d/${encoded}`)
  })

  const onFolderClick = (path: string) => startTransition(() => {
    fetcherSubfolder(path)
  })

  return (
    <Container
      maxWidth="xl"
      sx={{ mt: 4, mb: 4, minHeight: '100%' }}
      onClick={() => setShowMenu(false)}
    >
      <IconMenu
        posX={menuPos.x}
        posY={menuPos.y}
        hide={!showMenu}
        onDownload={() => {
          if (currentFile) {
            downloadFile(currentFile?.path)
            setCurrentFile(undefined)
          }
        }}
        onDelete={() => {
          if (currentFile) {
            deleteFile(currentFile)
            setCurrentFile(undefined)
          }
        }}
      />
      <Backdrop
        sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 1 }}
        open={!loadError && (!(files$.observed) || isPending)}
      >
        <CircularProgress color="primary" />
      </Backdrop>
      {loadError
        ? (
          <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column' }}>
            <Box
              role="alert"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1.5,
                py: 6,
                textAlign: 'center',
              }}
            >
              <ErrorOutlineIcon color="error" fontSize="large" />
              <Typography variant="h6" component="h2">
                无法读取下载目录
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 520, wordBreak: 'break-word' }}
              >
                {loadError}
              </Typography>
              <Button variant="outlined" size="small" onClick={retry}>
                重试
              </Button>
            </Box>
          </Paper>
        )
        : (
          <>
            {selectable.length === 0 && (
              <Paper sx={{ p: 2 }}>
                <Typography role="status" color="text.secondary">
                  未找到文件
                </Typography>
              </Paper>
            )}
            <Grid2
              container
              spacing={2}
              columns={{ xs: 4, sm: 8, md: 12, xl: 12 }}
            >
              {selectable.map((file, idx) => (
                <Grid2
                  size={{ xs: 4, sm: 8, md: 6, xl: 4 }}
                  key={file.path || idx}
                >
                  <Card
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setCurrentFile(file)
                      setMenuPos({ x: e.clientX, y: e.clientY })
                      setShowMenu(true)
                    }}
                  >
                    <CardActionArea
                      onClick={() => file.isDirectory
                        ? onFolderClick(file.path)
                        : onFileClick(file.path)}
                      aria-label={file.isDirectory
                        ? `打开文件夹「${file.name}」`
                        : `播放「${file.name}」`}
                    >
                      <FileCover file={file} serverAddr={serverAddr} />
                      <CardContent>
                        <Typography
                          gutterBottom
                          variant="h6"
                          component="div"
                          title={file.name}
                          sx={{ wordBreak: 'break-word' }}
                        >
                          {ellipsis(file.name, 100)}
                        </Typography>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          {file.isDirectory
                            ? <Chip label={file.name === '..' ? '上一级' : '文件夹'} size="small" />
                            : <Typography variant="body2" color="text.secondary">
                                {formatSize(file.size)}
                              </Typography>
                          }
                          {file.name !== '..' && file.modTime !== '' && (
                            <Typography variant="body2" color="text.secondary">
                              {new Date(file.modTime).toLocaleString()}
                            </Typography>
                          )}
                        </Stack>
                      </CardContent>
                    </CardActionArea>
                    <CardActions disableSpacing>
                      {!file.isDirectory && (
                        <Checkbox
                          edge="start"
                          size="small"
                          checked={file.selected}
                          onChange={() => addSelected(file.name)}
                          inputProps={{ 'aria-label': `选择「${file.name}」` }}
                        />
                      )}
                      <Box sx={{ flexGrow: 1 }} />
                      {!file.isDirectory && (
                        <>
                          <Tooltip title="下载此文件">
                            <IconButton
                              size="small"
                              onClick={() => downloadFile(file.path)}
                              aria-label={`下载「${file.name}」`}
                            >
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="删除此文件">
                            <IconButton
                              size="small"
                              onClick={() => deleteFile(file)}
                              aria-label={`删除「${file.name}」`}
                            >
                              <DeleteForeverIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </CardActions>
                  </Card>
                </Grid2>
              ))}
            </Grid2>
          </>
        )}
      <SpeedDial
        ariaLabel='archive actions'
        sx={{ position: 'absolute', bottom: 64, right: 24 }}
        icon={<SpeedDialIcon />}
      >
        <SpeedDialAction
          icon={<DeleteForeverIcon />}
          tooltipTitle={"删除所选"}
          tooltipOpen
          onClick={() => {
            if (selected$.value.length > 0) {
              setOpenDialog(true)
            }
          }}
        />
      </SpeedDial>
      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        aria-labelledby="delete-dialog-title"
      >
        <DialogTitle id="delete-dialog-title">
          确定吗？
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            即将删除：
          </DialogContentText>
          <ul>
            {selected$.value.map((entry, idx) => (
              <li key={idx}>{entry}</li>
            ))}
          </ul>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>
            取消
          </Button>
          <Button
            onClick={() => {
              deleteSelected()
              setOpenDialog(false)
            }}
            autoFocus
          >
            确定
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  )
}

const IconMenu: React.FC<{
  posX: number
  posY: number
  hide: boolean
  onDownload: () => void
  onDelete: () => void
}> = ({ posX, posY, hide, onDelete, onDownload }) => {
  return (
    <Paper sx={{
      width: 320,
      maxWidth: '100%',
      position: 'absolute',
      top: posY,
      left: posX,
      display: hide ? 'none' : 'block',
      zIndex: (theme) => theme.zIndex.drawer + 1,
    }}>
      <MenuList>
        <MenuItem onClick={onDownload}>
          <ListItemIcon>
            <DownloadIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>
            Download
          </ListItemText>
        </MenuItem>
        <MenuItem onClick={onDelete}>
          <ListItemIcon>
            <DeleteForeverIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>
            Delete
          </ListItemText>
        </MenuItem>
      </MenuList>
    </Paper>
  )
}