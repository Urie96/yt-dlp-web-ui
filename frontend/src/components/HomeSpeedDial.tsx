import AddCircleIcon from '@mui/icons-material/AddCircle'
import BuildCircleIcon from '@mui/icons-material/BuildCircle'
import ClearAllIcon from '@mui/icons-material/ClearAll'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import FormatListBulleted from '@mui/icons-material/FormatListBulleted'
import ViewAgendaIcon from '@mui/icons-material/ViewAgenda'
import {
  SpeedDial,
  SpeedDialAction,
  SpeedDialIcon
} from '@mui/material'
import { useAtom, useAtomValue } from 'jotai'
import { listViewState, serverURL } from '../atoms/settings'
import { useRPC } from '../hooks/useRPC'

type Props = {
  onDownloadOpen: () => void
  onEditorOpen: () => void
}

const HomeSpeedDial: React.FC<Props> = ({ onDownloadOpen, onEditorOpen }) => {
  const serverAddr = useAtomValue(serverURL)
  const [listView, setListView] = useAtom(listViewState)
  const { client } = useRPC()

  return (
    <SpeedDial
      // MUI derives the menu id from `ariaLabel`, and strips CJK to an empty
      // string, which leaves an unreachable aria-controls target. Keep the
      // derived id ASCII and supply the localised label on the Fab itself.
      ariaLabel="home-actions"
      FabProps={{ 'aria-label': '主页操作' }}
      sx={{ position: 'absolute', bottom: 64, right: 24 }}
      icon={<SpeedDialIcon />}
    >
      <SpeedDialAction
        icon={listView ? <ViewAgendaIcon /> : <FormatListBulleted />}
        tooltipTitle={listView ? '卡片视图' : "表格视图"}
        onClick={() => setListView(state => !state)}
      />
      <SpeedDialAction
        icon={<FolderZipIcon />}
        tooltipTitle={"下载 zip 压缩包中的文件"}
        onClick={() => window.open(`${serverAddr}/filebrowser/bulk`)}
      />
      <SpeedDialAction
        icon={<ClearAllIcon />}
        tooltipTitle={"清除已完成"}
        onClick={() => client.clearCompleted()}
      />
      <SpeedDialAction
        icon={<DeleteForeverIcon />}
        tooltipTitle={"全部中止"}
        onClick={() => client.killAll()}
      />
      <SpeedDialAction
        icon={<BuildCircleIcon />}
        tooltipTitle={"模板编辑器"}
        onClick={onEditorOpen}
      />
      <SpeedDialAction
        icon={<AddCircleIcon />}
        tooltipTitle={"新下载"}
        onClick={onDownloadOpen}
      />
    </SpeedDial>
  )
}

export default HomeSpeedDial