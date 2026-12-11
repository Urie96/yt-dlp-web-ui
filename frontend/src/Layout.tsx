import { ThemeProvider } from '@emotion/react'
import ChevronLeft from '@mui/icons-material/ChevronLeft'
import CloudDownloadIcon from '@mui/icons-material/CloudDownload'
import Dashboard from '@mui/icons-material/Dashboard'
import Menu from '@mui/icons-material/Menu'
import SettingsIcon from '@mui/icons-material/Settings'
import TerminalIcon from '@mui/icons-material/Terminal'
import UpdateIcon from '@mui/icons-material/Update'
import { Box, Divider, Stack, useMediaQuery } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import MuiDrawer from '@mui/material/Drawer'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { useAtomValue } from 'jotai'
import { useMemo, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { settingsState } from './atoms/settings'
import AppActions from './components/AppActions'
import AppBar from './components/AppBar'
import Drawer from './components/Drawer'
import Footer from './components/Footer'
import EventStreamSubscriber from './components/EventStreamSubscriber'
import ThemeMenu from './components/ThemeMenu'
import Toaster from './providers/ToasterProvider'
import { makeTheme } from './theme'

const drawerWidth = 240

const navItems = [
  { to: '/', label: '主页', icon: <Dashboard /> },
  { to: '/filebrowser', label: '文件浏览', icon: <CloudDownloadIcon /> },
  { to: '/subscriptions', label: '订阅', icon: <UpdateIcon /> },
  { to: '/log', label: '日志', icon: <TerminalIcon /> },
  { to: '/settings', label: '设置', icon: <SettingsIcon /> },
] as const

export default function Layout() {
  // `open` means "labels are visible" on desktop and "drawer is on screen" on
  // mobile, where the permanent rail would eat 18% of a 390px viewport.
  const [open, setOpen] = useState(false)

  const settings = useAtomValue(settingsState)
  const { pathname } = useLocation()
  const isMobile = useMediaQuery('(max-width:599.95px)')

  const theme = useMemo(
    () => makeTheme(settings.theme, settings.accent),
    [settings.theme, settings.accent]
  )

  const toggleDrawer = () => setOpen(state => !state)

  const navigation = (labelsVisible: boolean) => (
    <List
      component="nav"
      aria-label="主导航"
      sx={{ px: 1, py: 1 }}
      onClick={isMobile ? toggleDrawer : undefined}
    >
      {navItems.map(({ to, label, icon }) => {
        const selected = to === '/' ? pathname === '/' : pathname.startsWith(to)

        return (
          <ListItemButton
            key={to}
            component={Link}
            to={to}
            selected={selected}
            aria-current={selected ? 'page' : undefined}
            aria-label={label}
            sx={{ justifyContent: labelsVisible ? 'initial' : 'center' }}
          >
            <ListItemIcon>{icon}</ListItemIcon>
            {/* Collapsed rail: fade the label instead of cutting glyphs. */}
            <ListItemText
              primary={label}
              sx={{ opacity: labelsVisible ? 1 : 0, transition: 'opacity 200ms ease-out' }}
            />
          </ListItemButton>
        )
      })}
    </List>
  )

  // The AppBar only shifts sideways for the permanent (desktop) drawer.
  const barOpen = !isMobile && open

  return (
    <ThemeProvider theme={theme}>
      <title>{settings.appTitle}</title>
      <EventStreamSubscriber />
      <Box sx={{ display: 'flex' }}>
        <CssBaseline />
        <AppBar position="absolute" open={barOpen}>
          <Toolbar sx={{ pr: '24px' }}>
            <IconButton
              edge="start"
              color="inherit"
              aria-label={open ? '收起侧边栏' : '打开侧边栏'}
              onClick={toggleDrawer}
              sx={{
                marginRight: '36px',
                // The permanent rail is already on screen, so its toggle lives in it.
                ...(barOpen && { display: 'none' }),
              }}
            >
              <Menu />
            </IconButton>
            <Typography
              component="h1"
              variant="h6"
              color="inherit"
              noWrap
              sx={{ flexGrow: 1 }}
            >
              {settings.appTitle}
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0 }}>
              <ThemeMenu />
              <AppActions />
            </Stack>
          </Toolbar>
        </AppBar>
        {isMobile
          ? (
            <MuiDrawer
              variant="temporary"
              open={open}
              onClose={toggleDrawer}
              ModalProps={{ keepMounted: true }}
              PaperProps={{ sx: { width: drawerWidth } }}
            >
              <Toolbar />
              <Divider />
              {navigation(true)}
            </MuiDrawer>
          )
          : (
            <Drawer variant="permanent" open={open}>
              <Toolbar
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  px: [1],
                }}
              >
                <IconButton onClick={toggleDrawer} aria-label="收起侧边栏">
                  <ChevronLeft />
                </IconButton>
              </Toolbar>
              <Divider />
              {navigation(open)}
            </Drawer>
          )}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            minWidth: 0,
            // dvh instead of vh so mobile URL-bar chrome does not jump the shell.
            height: '100dvh',
            overflow: 'auto',
          }}
        >
          <Toolbar />
          <Outlet />
        </Box>
      </Box>
      <Footer />
      <Toaster />
    </ThemeProvider>
  )
}
