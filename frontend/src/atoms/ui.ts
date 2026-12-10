import { atom } from 'jotai'
import { activeDownloadsState } from './downloads'

// True only while a user-initiated action (e.g. submitting a download) is in
// flight. It must never be used to represent "waiting for the first RPC
// snapshot", otherwise an unreachable backend locks the whole UI behind the
// loading backdrop.
export const loadingAtom = atom(false)

export const totalDownloadSpeedState = atom<number>((get) =>
  get(activeDownloadsState)
    .map(d => d.progress.speed)
    .reduce((curr, next) => curr + next, 0)
)