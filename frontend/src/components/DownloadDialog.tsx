import { FileUpload } from '@mui/icons-material'
import CloseIcon from '@mui/icons-material/Close'
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Container,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  TextField
} from '@mui/material'
import AppBar from '@mui/material/AppBar'
import Dialog from '@mui/material/Dialog'
import Slide from '@mui/material/Slide'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { TransitionProps } from '@mui/material/transitions'
import { useAtom, useAtomValue } from 'jotai'
import {
  FC,
  Suspense,
  forwardRef,
  useMemo,
  useRef,
  useState,
  useTransition
} from 'react'
import {
  cookiesTemplateState,
  customArgsState,
  filenameTemplateState,
  savedTemplatesState
} from '../atoms/downloadTemplate'
import { settingsState } from '../atoms/settings'
import { availableDownloadPathsState, connectedState } from '../atoms/status'
import FormatsGrid from '../components/FormatsGrid'
import { useToast } from '../hooks/toast'
import { useRPC } from '../hooks/useRPC'
import type { DLMetadata } from '../types'
import { toFormatArgs } from '../utils'
import CustomArgsTextField from './CustomArgsTextField'
import ExtraDownloadOptions from './ExtraDownloadOptions'
import LoadingBackdrop from './LoadingBackdrop'

const Transition = forwardRef(function Transition(
  props: TransitionProps & {
    children: React.ReactElement
  },
  ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />
})

type Props = {
  open: boolean
  onClose: () => void
  onDownloadStart: (urls: string[]) => void
}

/**
 * Turns the pasted blob into an ordered, de-duplicated list.
 *
 * Every line is one URL: blank lines, `#` comments and repeats are dropped so
 * the backend never receives an empty `{URL: ""}` request.
 */
export const normalizeUrls = (raw: string | string[]): string[] => {
  const lines = Array.isArray(raw) ? raw : raw.split('\n')
  const seen = new Set<string>()
  const urls: string[] = []

  for (const line of lines) {
    const candidate = line.trim()
    if (candidate === '' || candidate.startsWith('#')) continue
    if (seen.has(candidate)) continue
    seen.add(candidate)
    urls.push(candidate)
  }

  return urls
}

const DownloadDialog: FC<Props> = ({ open, onClose, onDownloadStart }) => {
  const settings = useAtomValue(settingsState)
  const isConnected = useAtomValue(connectedState)
  const availableDownloadPaths = useAtomValue(availableDownloadPathsState)
  const savedTemplates = useAtomValue(savedTemplatesState)
  const customArgs = useAtomValue(customArgsState)
  const cookies = useAtomValue(cookiesTemplateState)

  const [downloadFormats, setDownloadFormats] = useState<DLMetadata>()
  const [pickedVideoFormat, setPickedVideoFormat] = useState('')
  const [pickedAudioFormat, setPickedAudioFormat] = useState('')
  const [pickedBestFormat, setPickedBestFormat] = useState('')
  const [isFormatsLoading, setIsFormatsLoading] = useState(false)

  const [downloadPath, setDownloadPath] = useState('')

  const [filenameTemplate, setFilenameTemplate] = useAtom(
    filenameTemplateState
  )

  const [fileExtension, setFileExtension] = useState('.%(ext)s')

  const [url, setUrl] = useState('')

  // The URL whose formats are being picked. Kept separately because the text
  // field is cleared once the format view opens.
  const [formatTarget, setFormatTarget] = useState('')

  const [isPlaylist, setIsPlaylist] = useState(false)
  const { client } = useRPC()
  const { pushMessage } = useToast()

  const customFilenameInputRef = useRef<HTMLInputElement>(null)

  const [isPending, startTransition] = useTransition()

  const codes = useMemo(() => {
    const picked = new Array<string>()
    if (pickedVideoFormat !== '') picked.push(pickedVideoFormat)
    if (pickedAudioFormat !== '') picked.push(pickedAudioFormat)
    if (pickedBestFormat !== '') picked.push(pickedBestFormat)
    return picked
  }, [pickedVideoFormat, pickedAudioFormat, pickedBestFormat])

  /**
    * Submits every URL of the list, then reports the whole batch once.
    *
    * The requests are issued one after another so the backend queue
    * (`queue_size`) is not flooded and the dialog stays open until the last
    * one has been accepted.
  */
  const sendUrls = (targets: string[]) => {
    if (targets.length === 0) return

    const downloadTemplate = `${customArgs} ${cookies}`
      .replace(/  +/g, ' ')
      .trim()

    startTransition(async () => {
      for (const target of targets) {
        await client.download({
          url: target,
          args: `${toFormatArgs(codes)} ${downloadTemplate}`,
          pathOverride: downloadPath ?? '',
          renameTo: settings.fileRenaming
            ? filenameTemplate + (settings.autoFileExtension ? fileExtension : '')
            : '',
          playlist: isPlaylist,
        })
      }

      setUrl('')
      setFormatTarget('')
      setDownloadFormats(undefined)
      resetInput()
      onDownloadStart(targets)
    })
  }

  /**
   * Retrive url from input and display the formats selection view
   */
  const sendUrlFormatSelection = () => {
    setPickedAudioFormat('')
    setPickedVideoFormat('')
    setPickedBestFormat('')

    const targets = normalizeUrls(url)

    if (targets.length > 1) {
      pushMessage('格式选择一次只能处理一个 URL', 'warning')
      return
    }

    if (isPlaylist) {
      pushMessage('播放列表不支持格式选择', 'warning')
      resetInput()
      onClose()
      return
    }

    setFormatTarget(targets[0] ?? '')
    setIsFormatsLoading(true)

    client.formats(targets[0] ?? '')
      ?.then(formats => {
        if (formats.result._type === 'playlist') {
          pushMessage('播放列表不支持格式选择，将按播放列表下载。', 'info')
          resetInput()
          onClose()
          return
        }
        setDownloadFormats(formats.result)
        resetInput()
      })
      .then(() => setIsFormatsLoading(false))
  }

  const urlTargets = useMemo(() => normalizeUrls(url), [url])

  const submitCurrent = () => {
    if (settings.formatSelection) {
      startTransition(() => sendUrlFormatSelection())
      return
    }

    // Once formats are picked the text field is empty, so fall back to the URL
    // that produced the format list.
    const targets = urlTargets.length > 0
      ? urlTargets
      : normalizeUrls(formatTarget)

    sendUrls(targets)
  }

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value)
  }

  const handleFilenameTemplateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilenameTemplate(e.target.value)
  }

  const handleFileExtensionChange = (e: SelectChangeEvent<string>) => {
    setFileExtension(e.target.value)
  }

  const parseUrlListFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files
    if (!files || files.length < 1) {
      return
    }

    const file = await files[0].text()
    const imported = normalizeUrls(file)

    // Show what was imported instead of firing requests the user cannot see.
    setUrl(imported.join('\n'))
  }

  const resetInput = () => {
    if (customFilenameInputRef.current) {
      customFilenameInputRef.current!.value = ''
    }
  }

  return (
    <Dialog
      fullScreen
      open={open}
      onClose={onClose}
      TransitionComponent={Transition}
      aria-labelledby="download-dialog-title"
    >
      <LoadingBackdrop isLoading={isPending || isFormatsLoading} />
      <AppBar sx={{ position: 'relative' }}>
        <Toolbar>
          <IconButton
            edge="start"
            color="inherit"
            onClick={onClose}
            aria-label="关闭"
          >
            <CloseIcon />
          </IconButton>
          <Typography
            id="download-dialog-title"
            sx={{ ml: 2, flex: 1 }}
            variant="h6"
            component="div"
          >
            下载
          </Typography>
        </Toolbar>
      </AppBar>
      <Box sx={{
        backgroundColor: (theme) => theme.palette.background.default,
        minHeight: (theme) => `calc(99vh - ${theme.mixins.toolbar.minHeight}px)`
      }}>
        <Container sx={{ my: 4 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Paper
                elevation={4}
                sx={{
                  p: 2,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <Grid container>
                  <TextField
                    multiline
                    fullWidth
                    minRows={2}
                    value={url}
                    label={"视频 URL"}
                    variant="outlined"
                    onChange={handleUrlChange}
                    onKeyDown={(e) => {
                      // Ctrl/Cmd+Enter submits, same as the button.
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault()
                        if (urlTargets.length > 0) submitCurrent()
                      }
                    }}
                    helperText={
                      urlTargets.length > 1
                        ? `已识别 ${urlTargets.length} 条 URL，将依次提交（支持每行一个，重复和空行已忽略）`
                        : '每行一个 URL，可一次粘贴多条；Ctrl/⌘ + Enter 直接开始'
                    }
                    FormHelperTextProps={{ sx: { mx: 0 } }}
                    disabled={
                      !isConnected
                      || (settings.formatSelection && downloadFormats != null)
                    }
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <label htmlFor="icon-button-file">
                            <input
                              hidden
                              id="icon-button-file"
                              type="file"
                              accept=".txt"
                              onChange={e => parseUrlListFile(e)}
                            />
                            <IconButton
                              color="primary"
                              aria-label="上传文件"
                              component="span"
                            >
                              <FileUpload />
                            </IconButton>
                          </label>
                        </InputAdornment>
                      ),
                    }}
                  />
                </Grid>
                <Grid container spacing={1} sx={{ mt: 1 }}>
                  <Grid item xs={12}>
                    <CustomArgsTextField />
                  </Grid>
                  {
                    settings.fileRenaming &&
                    <Grid item xs={
                      !settings.autoFileExtension && !settings.pathOverriding
                        ? 12
                        : !settings.autoFileExtension && settings.pathOverriding
                          ? 8
                          : settings.autoFileExtension && !settings.pathOverriding
                            ? 10
                            : 6
                    }>
                      <TextField
                        sx={{ mt: 1 }}
                        ref={customFilenameInputRef}
                        fullWidth
                        label={"自定义文件名（留空使用默认值）"}
                        variant="outlined"
                        value={filenameTemplate}
                        onChange={handleFilenameTemplateChange}
                        disabled={
                          !isConnected ||
                          (settings.formatSelection && downloadFormats != null)
                        }
                      />
                    </Grid>
                  }
                  {
                    settings.autoFileExtension &&
                    <Grid item xs={2}>
                      <Select
                        sx={{ mt: 1 }}
                        fullWidth
                        label={"自动添加文件扩展名"}
                        value={fileExtension}
                        onChange={handleFileExtensionChange}
                        variant="outlined">
                        <MenuItem value=".%(ext)s">自动</MenuItem>
                        <MenuItem value=".mp4">mp4</MenuItem>
                        <MenuItem value=".mkv">mkv</MenuItem>
                      </Select>
                    </Grid>
                  }
                  {
                    settings.pathOverriding &&
                    <Grid item xs={4}>
                      <FormControl fullWidth>
                        <Autocomplete
                          disablePortal
                          options={availableDownloadPaths.map((dir) => ({ label: dir, dir }))}
                          autoHighlight
                          getOptionLabel={(option) => option.label}
                          onChange={(_, value) => {
                            setDownloadPath(value?.dir!)
                          }}
                          renderOption={(props, option) => (
                            <Box
                              component="li"
                              sx={{ '& > img': { mr: 2, flexShrink: 0 } }}
                              {...props}>
                              {option.label}
                            </Box>
                          )}
                          sx={{ width: '100%', mt: 1 }}
                          renderInput={(params) => <TextField {...params} label={"自定义路径"} />}
                        />
                      </FormControl>
                    </Grid>
                  }
                </Grid>
                <Suspense>
                  {savedTemplates.length > 0 && <ExtraDownloadOptions />}
                </Suspense>
                <Grid container spacing={1} pt={2} justifyContent="space-between">
                  <Grid item>
                    <Grid item>
                      <FormControlLabel
                        control={<Checkbox onChange={() => setIsPlaylist(state => !state)} />}
                        checked={isPlaylist}
                        label={"下载播放列表（可能需要一段时间，提交后可以关闭页面等待）"}
                      />
                    </Grid>
                  </Grid>
                  <Grid item>
                    <Button
                      variant="contained"
                      disabled={urlTargets.length === 0}
                      onClick={submitCurrent}
                    >
                      {
                        settings.formatSelection
                          ? "选择格式"
                          : "开始"
                      }
                    </Button>
                  </Grid>
                </Grid>
              </Paper>
            </Grid>
          </Grid >
          {/* Format Selection grid */}
          {downloadFormats && <FormatsGrid
            downloadFormats={downloadFormats}
            onBestQualitySelected={(id) => {
              setPickedBestFormat(id)
              setPickedVideoFormat('')
              setPickedAudioFormat('')
            }}
            onVideoSelected={(id) => {
              setPickedVideoFormat(id)
              setPickedBestFormat('')
            }}
            onAudioSelected={(id) => {
              setPickedAudioFormat(id)
              setPickedBestFormat('')
            }}
            onClear={() => {
              setPickedAudioFormat('')
              setPickedVideoFormat('')
              setPickedBestFormat('')
            }}
            onSubmit={() => submitCurrent()}
            pickedBestFormat={pickedBestFormat}
            pickedVideoFormat={pickedVideoFormat}
            pickedAudioFormat={pickedAudioFormat}
          />}
        </Container>
      </Box>
    </Dialog>
  )
}

export default DownloadDialog