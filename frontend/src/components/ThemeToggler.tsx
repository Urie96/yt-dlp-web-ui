import Brightness4 from '@mui/icons-material/Brightness4'
import Brightness5 from '@mui/icons-material/Brightness5'
import BrightnessAuto from '@mui/icons-material/BrightnessAuto'
import { ListItemButton, ListItemIcon, ListItemText } from '@mui/material'
import { Theme, themeState } from '../atoms/settings'
import { useAtom } from 'jotai'

const themes: Theme[] = ['system', 'light', 'dark']

const labels: Record<Theme, string> = {
  system: '跟随系统',
  light: '浅色',
  dark: '深色',
}

const icons: Record<Theme, React.ReactNode> = {
  system: <BrightnessAuto />,
  light: <Brightness4 />,
  dark: <Brightness5 />,
}

const ThemeToggler: React.FC<{ open?: boolean }> = ({ open = true }) => {
  const [theme, setTheme] = useAtom(themeState)

  const next = themes[(themes.indexOf(theme) + 1) % themes.length]

  return (
    <ListItemButton
      onClick={() => setTheme(next)}
      aria-label={`主题：${labels[theme]}，点击切换为${labels[next]}`}
      sx={{ justifyContent: open ? 'initial' : 'center' }}
    >
      <ListItemIcon>
        {icons[theme]}
      </ListItemIcon>
      <ListItemText
        primary="主题"
        secondary={labels[theme]}
        slotProps={{ secondary: { variant: 'caption' } }}
        sx={{ opacity: open ? 1 : 0, transition: 'opacity 200ms ease-out' }}
      />
    </ListItemButton>
  )
}

export default ThemeToggler
