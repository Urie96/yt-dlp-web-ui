import * as O from 'fp-ts/Option'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useRef } from 'react'
import { downloadsState } from '../atoms/downloads'
import { eventsEndpoint, serverAddressAndPortState } from '../atoms/settings'
import { connectedState } from '../atoms/status'
import { useToast } from '../hooks/toast'
import type { RPCResult } from '../types'
import { datetimeCompareFunc } from '../utils'

// batch DOM updates: the backend pushes at most one event per download every
// 100ms, a burst of events must not cause a render each
const FLUSH_DELAY = 100
const RECONNECT_DELAY = 3000

const sortDownloads = (downloads: RPCResult[]) =>
  downloads.sort((a, b) => datetimeCompareFunc(b.info.created_at, a.info.created_at))

const parse = <T,>(raw: string): T | null => {
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

const EventStreamSubscriber: React.FC = () => {
  const setConnected = useSetAtom(connectedState)
  const setDownloads = useSetAtom(downloadsState)

  const endpoint = useAtomValue(eventsEndpoint)
  const serverAddressAndPort = useAtomValue(serverAddressAndPortState)

  const { pushMessage } = useToast()

  // pushMessage changes on every render: keep it in a ref so that the effect
  // below does not tear the connection down on each state update
  const toast = useRef(pushMessage)
  toast.current = pushMessage

  useEffect(() => {
    // downloads are kept by id: the server sends the full list once, then only
    // the changed entries, exactly like a client-side cache
    const store = new Map<string, RPCResult>()

    let source: EventSource | null = null
    let flushTimer: number | null = null
    let reconnectTimer: number | null = null
    let closed = false

    const flush = () => {
      flushTimer = null
      setDownloads(O.some(sortDownloads([...store.values()])))
    }

    const scheduleFlush = () => {
      if (flushTimer !== null) return
      flushTimer = window.setTimeout(flush, FLUSH_DELAY)
    }

    const connect = () => {
      if (closed) return

      reconnectTimer = null
      source = new EventSource(endpoint)

      source.onopen = () => {
        setConnected(true)
        toast.current(`已连接到 ${serverAddressAndPort}`, 'success')
      }

      source.addEventListener('snapshot', event => {
        const downloads = parse<RPCResult[]>((event as MessageEvent<string>).data)
        if (!downloads) return

        store.clear()
        downloads.forEach(d => store.set(d.id, d))
        scheduleFlush()
      })

      source.addEventListener('upsert', event => {
        const download = parse<RPCResult>((event as MessageEvent<string>).data)
        if (!download?.id) return

        store.set(download.id, download)
        scheduleFlush()
      })

      source.addEventListener('remove', event => {
        const payload = parse<{ id: string }>((event as MessageEvent<string>).data)
        if (!payload?.id) return

        store.delete(payload.id)
        scheduleFlush()
      })

      source.onerror = () => {
        setConnected(false)

        // EventSource retries by itself on network errors, but gives up for
        // good on a failed handshake (e.g. the endpoint answered with a 404)
        if (source?.readyState === EventSource.CLOSED && !closed) {
          reconnectTimer = window.setTimeout(connect, RECONNECT_DELAY)
        }
      }
    }

    connect()

    return () => {
      closed = true
      source?.close()

      if (flushTimer !== null) window.clearTimeout(flushTimer)
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)

      setConnected(false)
    }
  }, [endpoint, serverAddressAndPort, setDownloads, setConnected])

  return null
}

export default EventStreamSubscriber
