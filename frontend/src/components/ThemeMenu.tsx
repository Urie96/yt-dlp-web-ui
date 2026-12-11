import ContrastIcon from '@mui/icons-material/Contrast'
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined'
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip
} from '@mui/material'
import { useAtom } from 'jotai'
import { useState } from 'react'
import { Theme, themeState } from '../atoms/settings'

const themes: Theme[] = ['system', 'light', 'dark']

const labels: Record<Theme, string> = {
  system: '跟随系统',
  light: '浅色',
  dark: '深色',
}

const icons: Record<Theme, React.ReactNode> = {
  system: <ContrastIcon fontSize="small" />,
  light: <LightModeOutlinedIcon fontSize="small" />,
  dark: <DarkModeOutlinedIcon fontSize="small" />,
}

/**
 * Theme picker.
 *
 * It used to be a row inside the sidebar nav list, where it read as another
 * destination and cycled blindly through three states. As an app-bar icon
 * button with an explicit menu it is out of the navigation, and the current
 * choice is visible instead of guessed.
 */
const ThemeMenu: React.FC = () => {
  const [theme, setTheme] = useAtom(themeState)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  return (
    <>
      <Tooltip title={`主题：${labels[theme]}`}>
        <IconButton
          color="inherit"
          aria-label={`主题：${labels[theme]}`}
          aria-haspopup="menu"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(e) => setAnchor(e.currentTarget)}
        >
          {icons[theme]}
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {themes.map(option => (
          <MenuItem
            key={option}
            selected={theme === option}
            onClick={() => {
              setTheme(option)
              setAnchor(null)
            }}
          >
            <ListItemIcon>{icons[option]}</ListItemIcon>
            <ListItemText>{labels[option]}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

export default ThemeMenu
