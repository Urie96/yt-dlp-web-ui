import {
  amber,
  blue,
  deepOrange,
  green,
  pink,
  purple,
  red,
  teal
} from '@mui/material/colors'
import { pipe } from 'fp-ts/lib/function'
import { Accent, ThemeNarrowed } from './atoms/settings'
import { ProcessStatus, RPCResult } from './types'

export function validateIP(ipAddr: string): boolean {
  let ipRegex = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]\d|\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]\d|\d)){3}$/gm
  return ipRegex.test(ipAddr)
}

export function validateDomain(url: string): boolean {
  const urlRegex = /(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()!@:%_\+.~#?&\/\/=]*)/
  const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

  const [name, slug] = url.split('/')

  return urlRegex.test(url) || name === 'localhost' && slugRegex.test(slug)
}

export const ellipsis = (str: string, lim: number) =>
  str.length > lim
    ? `${str.substring(0, lim)}...`
    : str

export function toFormatArgs(codes: string[]): string {
  if (codes.length > 1) {
    return codes.reduce((v, a) => ` -f ${v}+${a}`)
  }
  if (codes.length === 1) {
    return ` -f ${codes[0]}`
  }
  return ''
}

export function formatSize(bytes: number): string {
  const threshold = 1024
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB', 'ZiB', 'YiB']

  let i = 0
  while (bytes >= threshold) {
    bytes /= threshold
    i = i + 1
  }

  return `${bytes.toFixed(i == 0 ? 0 : 2)} ${units.at(i)}`
}

export const formatSpeedMiB = (val: number) =>
  `${(val / 1_048_576).toFixed(2)} MiB/s`

export const datetimeCompareFunc = (a: string, b: string) =>
  new Date(a).getTime() - new Date(b).getTime()

export function mapProcessStatus(status: ProcessStatus) {
  switch (status) {
    case ProcessStatus.PENDING:
      return 'Pending'
    case ProcessStatus.DOWNLOADING:
      return 'Downloading'
    case ProcessStatus.COMPLETED:
      return 'Completed'
    case ProcessStatus.ERRORED:
      return 'Error'
    default:
      return 'Pending'
  }
}

export const prefersDarkMode = () =>
  window.matchMedia('(prefers-color-scheme: dark)').matches

export const base64URLEncode = (s: string) => pipe(
  s,
  s => String.fromCodePoint(...new TextEncoder().encode(s)),
  btoa,
  encodeURIComponent
)

/**
 * Accent shades per mode.
 *
 * The accent is also used as text (text buttons, focused labels) and as a 1px
 * indicator, so every value has to clear 4.5:1 against its own surface:
 * - light: on `#FFFFFF` paper
 * - dark:  on `#1B2336` paper
 *
 * That rules out MUI's lighter yellow/orange ramps: `amber[800]` is only 2.28:1
 * on white, `deepOrange[700]` 3.9:1, `purple[300]` 4.4:1 on our dark paper.
 */
const accentPalette: Record<Accent, Record<ThemeNarrowed, string>> = {
  default: { light: blue[700], dark: blue[300] },
  red: { light: red[700], dark: red[300] },
  orange: { light: deepOrange[900], dark: deepOrange[300] },
  // MUI has no amber shade dark enough for light mode; use the same tone the
  // light-theme warning token uses.
  amber: { light: '#B45309', dark: amber[300] },
  green: { light: green[800], dark: green[300] },
  teal: { light: teal[700], dark: teal[300] },
  purple: { light: purple[600], dark: purple[200] },
  pink: { light: pink[600], dark: pink[300] },
}

export const getAccentValue = (accent: Accent, mode: ThemeNarrowed) =>
  accentPalette[accent]?.[mode] ?? accentPalette.default[mode]
export const isCompleted = (r: RPCResult) =>
  r.progress.process_status === ProcessStatus.COMPLETED
  || r.progress.percentage === '-1'

export const isErrored = (r: RPCResult) =>
  r.progress.process_status === ProcessStatus.ERRORED

/** Completed or errored: the row is terminal and can only be cleared. */
export const isTerminal = (r: RPCResult) => isCompleted(r) || isErrored(r)

export type StatusKind = 'pending' | 'downloading' | 'completed' | 'error'

export function statusKind(r: RPCResult): StatusKind {
  if (isErrored(r)) return 'error'
  if (isCompleted(r)) return 'completed'
  if (r.progress.process_status === ProcessStatus.PENDING) return 'pending'
  return 'downloading'
}

const statusLabels: Record<StatusKind, string> = {
  pending: '等待',
  downloading: '下载中',
  completed: '已完成',
  error: '错误',
}

export const statusLabel = (r: RPCResult) => statusLabels[statusKind(r)]

export const downloadTitle = (r: RPCResult) => {
  if (r.info.title) return r.info.title

  // Older snapshots may lack metadata; the saved filename still carries the
  // real title (yt-dlp uses %(title)s.%(ext)s by default).
  const saved = r.output?.savedFilePath ?? ''
  const base = saved.split(/[\\/]/).pop() ?? ''
  const stem = base.replace(/\.[^.]+$/, '')
  if (stem) return stem

  return r.info.url || '未知标题'
}
