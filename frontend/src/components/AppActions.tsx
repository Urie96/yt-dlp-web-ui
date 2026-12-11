import AddIcon from '@mui/icons-material/Add'
import BuildCircleIcon from '@mui/icons-material/BuildCircle'
import ClearAllIcon from '@mui/icons-material/ClearAll'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import ViewAgendaIcon from '@mui/icons-material/ViewAgenda'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
  useMediaQuery
} from '@mui/material'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { Suspense, useState } from 'react'
import { loadingAtom } from '../atoms/ui'
import { downloadsState } from '../atoms/downloads'
import { listViewState, serverURL } from '../atoms/settings'
import { useToast } from '../hooks/toast'
import { useRPC } from '../hooks/useRPC'
import DownloadDialog from './DownloadDialog'
import TemplatesEditor from './TemplatesEditor'

/**
 * Primary ("new download") plus the secondary download actions.
 *
 * These used to live in a SpeedDial, which meant a high-frequency action was
 * two steps away *and* behind a hover-only popup that collapsed whenever the
 * pointer left the corner. They now sit in the app bar: one click every time,
 * reachable by keyboard, and the tooltip-only labels became real menu items.
 */
const AppActions: React.FC = () => {
  const [listView, setListView] = useAtom(listViewState)
  const downloads = useAtomValue(downloadsState)
  const setIsLoading = useSetAtom(loadingAtom)
  const { client } = useRPC()
  const { pushMessage } = useToast()
  const isMobile = useMediaQuery('(max-width:599.95px)')

  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [openDownload, setOpenDownload] = useState(false)
  const [openEditor, setOpenEditor] = useState(false)
  const [openKillAll, setOpenKillAll] = useState(false)

  const serverAddr = useAtomValue(serverURL)
  const hasDownloads = downloads._tag === 'Some' && downloads.value.length > 0

  // Failsafe: never leave the blocking backdrop on screen if the backend does
  // not answer.
  const startLoading = () => {
    setIsLoading(true)
    window.setTimeout(() => setIsLoading(false), 10_000)
  }

  const closeMenu = () => setMenuAnchor(null)

  return (
    <>
      <Tooltip title="更多操作">
        <IconButton
          color="inherit"
          aria-label="更多操作"
          aria-haspopup="menu"
          aria-expanded={menuAnchor ? 'true' : undefined}
          onClick={(e) => setMenuAnchor(e.currentTarget)}
        >
          <MoreVertIcon />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={menuAnchor}
        open={menuAnchor !== null}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          onClick={() => {
            setListView(state => !state)
            closeMenu()
          }}
        >
          <ListItemIcon>
            {listView ? <ViewAgendaIcon fontSize="small" /> : <FormatListBulletedIcon fontSize="small" />}
          </ListItemIcon>
          <ListItemText>{listView ? '卡片视图' : '表格视图'}</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setOpenEditor(true)
            closeMenu()
          }}
        >
          <ListItemIcon><BuildCircleIcon fontSize="small" /></ListItemIcon>
          <ListItemText>模板编辑器</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={!hasDownloads}
          onClick={() => {
            window.open(`${serverAddr}/filebrowser/bulk`)
            closeMenu()
          }}
        >
          <ListItemIcon><FolderZipIcon fontSize="small" /></ListItemIcon>
          <ListItemText>打包下载全部文件</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem
          disabled={!hasDownloads}
          onClick={async () => {
            closeMenu()
            startLoading()
            await client.clearCompleted()
            pushMessage('已清除已完成的下载', 'info')
          }}
        >
          <ListItemIcon><ClearAllIcon fontSize="small" /></ListItemIcon>
          <ListItemText>清除已完成</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={!hasDownloads}
          onClick={() => {
            closeMenu()
            setOpenKillAll(true)
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon><DeleteForeverIcon fontSize="small" color="error" /></ListItemIcon>
          <ListItemText>全部中止</ListItemText>
        </MenuItem>
      </Menu>

      {/* One click, always in the same place — no hover, no popup travel. */}
      {isMobile
        ? (
          <Tooltip title="新建下载">
            <IconButton
              color="primary"
              aria-label="新建下载"
              onClick={() => setOpenDownload(true)}
            >
              <AddIcon />
            </IconButton>
          </Tooltip>
        )
        : (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setOpenDownload(true)}
            sx={{ ml: 1 }}
          >
            新建下载
          </Button>
        )}

      {/* Both dialogs read async atoms, so they need a Suspense boundary. */}
      <Suspense fallback={null}>
        <DownloadDialog
          open={openDownload}
          onClose={() => {
            setOpenDownload(false)
            startLoading()
          }}
          onDownloadStart={(urls) => {
            pushMessage(
              urls.length > 1 ? `已提交 ${urls.length} 个下载` : `已提交 ${urls[0]}`,
              'info'
            )
            setOpenDownload(false)
            startLoading()
          }}
        />
        <TemplatesEditor open={openEditor} onClose={() => setOpenEditor(false)} />
      </Suspense>

      <Dialog
        open={openKillAll}
        onClose={() => setOpenKillAll(false)}
        aria-labelledby="kill-all-dialog-title"
      >
        <DialogTitle id="kill-all-dialog-title">中止全部下载？</DialogTitle>
        <DialogContent>
          <DialogContentText>
            所有进行中和排队中的下载都会被中止，已完成的文件不受影响。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenKillAll(false)}>取消</Button>
          <Button
            color="error"
            variant="contained"
            onClick={async () => {
              setOpenKillAll(false)
              startLoading()
              await client.killAll()
              pushMessage('已中止全部下载', 'info')
            }}
          >
            全部中止
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default AppActions
