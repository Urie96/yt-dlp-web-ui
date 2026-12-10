import { Chip } from '@mui/material'
import { versionState } from '../atoms/status'
import { useAtomValue } from 'jotai'

const VersionIndicator: React.FC = () => {
  const version = useAtomValue(versionState)

  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      <Chip label={`v${__APP_VERSION__}`} variant="outlined" size="small" />
      <Chip
        label={version.ytdlpVersion ? `yt-dlp ${version.ytdlpVersion}` : 'yt-dlp 未检测到'}
        variant="outlined"
        size="small"
      />
    </div>
  )
}

export default VersionIndicator