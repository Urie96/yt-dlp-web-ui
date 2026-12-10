import { TextField } from '@mui/material'
import { useAtom, useAtomValue } from 'jotai'
import { customArgsState } from '../atoms/downloadTemplate'
import { settingsState } from '../atoms/settings'
import { useEffect } from 'react'

const CustomArgsTextField: React.FC = () => {

  const settings = useAtomValue(settingsState)

  const [customArgs, setCustomArgs] = useAtom(customArgsState)

  useEffect(() => {
    setCustomArgs('')
  }, [])

  const handleCustomArgsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomArgs(e.target.value)
  }

  return (
    <TextField
      fullWidth
      label={"自定义 yt-dlp 参数"}
      variant="outlined"
      onChange={handleCustomArgsChange}
      value={customArgs}
      disabled={settings.formatSelection}
    />
  )
}

export default CustomArgsTextField