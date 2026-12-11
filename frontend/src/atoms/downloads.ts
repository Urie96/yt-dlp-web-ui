import * as O from 'fp-ts/Option'
import { pipe } from 'fp-ts/lib/function'
import { RPCResult } from '../types'
import { atom } from 'jotai'
import { isTerminal, statusKind } from '../utils'

export const downloadsState = atom<O.Option<RPCResult[]>>(O.none)

export const loadingDownloadsState = atom<boolean>((get) => O.isNone(get(downloadsState)))

export const activeDownloadsState = atom<RPCResult[]>((get) => pipe(
  get(downloadsState),
  O.getOrElse(() => new Array<RPCResult>())
))

/**
 * `all` is the unfiltered list; the rest map onto {@link statusKind}.
 */
export type DownloadFilter = 'all' | 'downloading' | 'pending' | 'completed' | 'error'

export const downloadFilterState = atom<DownloadFilter>('all')

export const downloadSearchState = atom<string>('')

export const downloadCountsState = atom<Record<DownloadFilter, number>>((get) => {
  const counts: Record<DownloadFilter, number> = {
    all: 0,
    downloading: 0,
    pending: 0,
    completed: 0,
    error: 0,
  }

  for (const download of get(activeDownloadsState)) {
    counts.all += 1
    counts[statusKind(download)] += 1
  }

  return counts
})

const matchesFilter = (download: RPCResult, filter: DownloadFilter) =>
  filter === 'all' || statusKind(download) === filter

const matchesSearch = (download: RPCResult, query: string) => {
  if (query === '') return true

  const haystack = `${download.info.title ?? ''} ${download.info.url ?? ''}`.toLowerCase()

  return haystack.includes(query)
}

export const filteredDownloadsState = atom<RPCResult[]>((get) => {
  const query = get(downloadSearchState).trim().toLowerCase()
  const filter = get(downloadFilterState)

  return get(activeDownloadsState).filter(download =>
    matchesFilter(download, filter) && matchesSearch(download, query)
  )
})

/** Completed-or-errored: these rows are terminal and can only be cleared. */
export const isTerminalDownload = isTerminal
