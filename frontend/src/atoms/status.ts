import { pipe } from 'fp-ts/lib/function'
import { of } from 'fp-ts/lib/Task'
import { getOrElse } from 'fp-ts/lib/TaskEither'
import { ffetch } from '../lib/httpClient'
import { VersionInfo } from '../types'
import { rpcClientState } from './rpc'
import { serverURL } from './settings'
import { atom } from 'jotai'

export const connectedState = atom(false)

export const availableDownloadPathsState = atom(async (get) => {
  const res = await get(rpcClientState).directoryTree()
    .catch(() => ({ result: [] }))
  return res.result
})

export const versionState = atom<Promise<VersionInfo>>(async (get) => await pipe(
  ffetch<VersionInfo>(`${get(serverURL)}/api/v1/version`),
  getOrElse(() => pipe(
    {
      version: 'dev',
      ytdlpVersion: '',
    },
    of
  )),
)())