import {
  Box,
  Checkbox,
  Container,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  Switch,
  TextField,
  Typography,
  useTheme
} from '@mui/material'
import { useAtom } from 'jotai'
import { Suspense, useEffect, useMemo, useState } from 'react'
import {
  Subject,
  debounceTime,
  distinctUntilChanged,
  map,
  takeWhile
} from 'rxjs'
import {
  Accent,
  Theme,
  accentLabels,
  accentState,
  accents,
  appTitleState,
  fileRenamingState,
  autoFileExtensionState,
  formatSelectionState,
  pathOverridingState,
  servedFromReverseProxyState,
  servedFromReverseProxySubDirState,
  serverAddressState,
  serverPortState,
  themeState
} from '../atoms/settings'
import CookiesTextField from '../components/CookiesTextField'
import { useToast } from '../hooks/toast'
import { getAccentValue, validateDomain, validateIP } from '../utils'

// NEED ABSOLUTELY TO BE SPLIT IN MULTIPLE COMPONENTS
export default function Settings() {
  const [reverseProxy, setReverseProxy] = useAtom(servedFromReverseProxyState)
  const [baseURL, setBaseURL] = useAtom(servedFromReverseProxySubDirState)

  const [formatSelection, setFormatSelection] = useAtom(formatSelectionState)
  const [pathOverriding, setPathOverriding] = useAtom(pathOverridingState)
  const [fileRenaming, setFileRenaming] = useAtom(fileRenamingState)
  const [autoFileExtension, setAutoFileExtension] = useAtom(autoFileExtensionState)

  const [serverAddr, setServerAddr] = useAtom(serverAddressState)
  const [serverPort, setServerPort] = useAtom(serverPortState)

  const [appTitle, setApptitle] = useAtom(appTitleState)
  const [accent, setAccent] = useAtom(accentState)
  // `theme` below is the persisted preference, so the MUI object needs its own name.
  const muiTheme = useTheme()

  const [theme, setTheme] = useAtom(themeState)

  const [invalidIP, setInvalidIP] = useState(false)

  const { pushMessage } = useToast()

  const baseURL$ = useMemo(() => new Subject<string>(), [])
  const serverAddr$ = useMemo(() => new Subject<string>(), [])
  const serverPort$ = useMemo(() => new Subject<string>(), [])

  useEffect(() => {
    const sub = baseURL$
      .pipe(debounceTime(500))
      .subscribe(baseURL => {
        setBaseURL(baseURL)
        pushMessage("需要刷新页面才能生效", 'info')
      })
    return () => sub.unsubscribe()
  }, [])

  useEffect(() => {
    const sub = serverAddr$
      .pipe(
        debounceTime(500),
        distinctUntilChanged()
      )
      .subscribe(addr => {
        if (validateIP(addr)) {
          setInvalidIP(false)
          setServerAddr(addr)
          pushMessage("需要刷新页面才能生效", 'info')
        } else if (validateDomain(addr)) {
          setInvalidIP(false)
          setServerAddr(addr)
          pushMessage("需要刷新页面才能生效", 'info')
        } else {
          setInvalidIP(true)
        }
      })
    return () => sub.unsubscribe()
  }, [serverAddr$])

  useEffect(() => {
    const sub = serverPort$
      .pipe(
        debounceTime(500),
        map(val => Number(val)),
        takeWhile(val => isFinite(val) && val <= 65535),
      )
      .subscribe(port => {
        setServerPort(port)
        pushMessage("需要刷新页面才能生效", 'info')
      })
    return () => sub.unsubscribe()
  }, [])

  /**
   * Theme toggler handler 
   */
  const handleThemeChange = (event: SelectChangeEvent<Theme>) => {
    setTheme(event.target.value as Theme)
  }

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 8 }}>
      <Paper
        sx={{
          p: 2.5,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 240,
        }}
      >
        <Typography pb={2} variant="h6" component="h2">
          {"设置"}
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} md={11}>
            <TextField
              fullWidth
              label={"服务器地址"}
              defaultValue={serverAddr}
              error={invalidIP}
              onChange={(e) => serverAddr$.next(e.currentTarget.value)}
            />
          </Grid>
          <Grid item xs={12} md={1}>
            <TextField
              disabled={reverseProxy}
              fullWidth
              label={"端口"}
              defaultValue={serverPort}
              onChange={(e) => serverPort$.next(e.currentTarget.value)}
              error={isNaN(Number(serverPort)) || Number(serverPort) > 65535}
            />
          </Grid>
          <Grid item xs={12} md={12}>
            <TextField
              fullWidth
              label={"App 标题"}
              defaultValue={appTitle}
              onChange={(e) => setApptitle(e.currentTarget.value)}
              error={appTitle === ''}
            />
          </Grid>
          <Grid item xs={12}>
            <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
              反向代理
            </Typography>
            <FormControlLabel
              control={
                <Checkbox
                  defaultChecked={reverseProxy}
                  onChange={() => setReverseProxy(state => !state)}
                />
              }
              label={"处于反向代理的子目录后"}
              sx={{ mb: 1 }}
            />
            <TextField
              fullWidth
              label={"URL 基础路径（用于反向代理子目录），默认为空"}
              defaultValue={baseURL}
              onChange={(e) => {
                let value = e.currentTarget.value
                if (value.startsWith('/')) {
                  value = value.substring(1)
                }
                if (value.endsWith('/')) {
                  value = value.substring(0, value.length - 1)
                }
                baseURL$.next(value)
              }}
              sx={{ mb: 2 }}
            />
          </Grid>
        </Grid>
        <Typography variant="h6" component="h2" sx={{ mt: 0.5, mb: 2 }}>
          外观
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel id="theme-label">{"主题"}</InputLabel>
              <Select
                labelId="theme-label"
                value={theme}
                label={"主题"}
                onChange={handleThemeChange}
              >
                <MenuItem value="light">{"明亮主题"}</MenuItem>
                <MenuItem value="dark">{"黑暗主题"}</MenuItem>
                <MenuItem value="system">跟随系统</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel id="accent-label">{"强调色"}</InputLabel>
              <Select
                labelId="accent-label"
                value={accent}
                label={"强调色"}
                onChange={(e) => setAccent(e.target.value as Accent)}
              >
                {accents.map((option) => (
                  <MenuItem key={option} value={option}>
                    <Box
                      component="span"
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        mr: 1,
                        flexShrink: 0,
                        backgroundColor: getAccentValue(option, muiTheme.palette.mode),
                      }}
                      aria-hidden="true"
                    />
                    {accentLabels[option]}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
        <Typography variant="h6" component="h2" sx={{ mt: 2, mb: 0.5 }}>
          {"通用下载设置"}
        </Typography>

        <FormControlLabel
          control={
            <Switch
              defaultChecked={formatSelection}
              onChange={() => {
                setFormatSelection(!formatSelection)
              }}
            />
          }
          label={"启用视频/音频格式选择"}
        />
        <Grid>
          <Typography variant="h6" component="h2" sx={{ mt: 2, mb: 0.5 }}>
            {"覆盖"}
          </Typography>
          <Stack direction="column">
            <FormControlLabel
              control={
                <Switch
                  defaultChecked={!!pathOverriding}
                  onChange={() => {
                    setPathOverriding(state => !state)
                  }}
                />
              }
              label={"启用输出路径覆盖"}
            />
            <FormControlLabel
              control={
                <Switch
                  defaultChecked={fileRenaming}
                  onChange={() => {
                    if (fileRenaming) {
                      setAutoFileExtension(false)
                    }
                    setFileRenaming(state => !state)
                  }}
                />
              }
              label={"启用输出文件名覆盖"}
            />
            {
              <FormControlLabel
                control={
                  <Switch
                    disabled={!fileRenaming}
                    checked={fileRenaming ? autoFileExtension : false}
                    defaultChecked={autoFileExtension}
                    onChange={() => {
                      setAutoFileExtension(state => !state)
                    }}
                  />
                }
                label={"自动文件扩展名"}
              /> 
            }
          </Stack>
        </Grid>
        <Grid sx={{ mr: 1, mt: 2 }}>
          <Typography variant="h6" component="h2" sx={{ mb: 2 }}>
            Cookies
          </Typography>
          <Suspense>
            <CookiesTextField />
          </Suspense>
        </Grid>
      </Paper>
    </Container>
  )
}
