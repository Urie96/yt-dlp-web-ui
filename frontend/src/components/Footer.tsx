import DownloadIcon from '@mui/icons-material/Download'
import SettingsEthernet from '@mui/icons-material/SettingsEthernet'
import { AppBar, CircularProgress, Divider, Toolbar } from '@mui/material'
import { Suspense } from 'react'
import { settingsState } from '../atoms/settings'
import { connectedState } from '../atoms/status'
import { totalDownloadSpeedState } from '../atoms/ui'
import { formatSpeedMiB } from '../utils'
import VersionIndicator from './VersionIndicator'
import { useAtomValue } from 'jotai'

const Footer: React.FC = () => {
  const settings = useAtomValue(settingsState)
  const isConnected = useAtomValue(connectedState)
  const totalDownloadSpeed = useAtomValue(totalDownloadSpeedState)

  return (
    <AppBar
      component="footer"
      aria-label="连接与速度状态"
      position="fixed"
      sx={{
        top: 'auto',
        bottom: 0,
        height: 48,
        zIndex: 1200,
        // The shared AppBar theme paints a bottom border; this bar sits at the
        // bottom edge, so it needs a top border instead.
        borderTop: '1px solid',
        borderBottom: 0,
      }}
    >
      <Toolbar sx={{
        paddingBottom: 2,
        fontSize: 14,
        display: 'flex', gap: 1, justifyContent: 'space-between'
      }}>
        <Suspense fallback={<CircularProgress size={15} />}>
          <VersionIndicator />
        </Suspense>
        <div style={{ display: 'flex', gap: 4, 'alignItems': 'center' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            marginRight: 'px',
            gap: 3,
          }}>
            <DownloadIcon />
            <span>
              {formatSpeedMiB(totalDownloadSpeed)}
            </span>
            <Divider orientation="vertical" flexItem />
            <SettingsEthernet />
            <span>
              {isConnected ? settings.serverAddr : "未连接"}
            </span>
          </div>
        </div>
      </Toolbar>
    </AppBar>
  )
}

export default Footer