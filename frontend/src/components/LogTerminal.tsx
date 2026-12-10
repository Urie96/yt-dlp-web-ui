import { useAtomValue } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { serverURL } from '../atoms/settings'

const MAX_LINES = 500
const RECONNECT_DELAY = 3000

const LogTerminal: React.FC = () => {
  const [logBuffer, setLogBuffer] = useState<string[]>([])
  const [connected, setConnected] = useState(false)

  const boxRef = useRef<HTMLDivElement>(null)

  const serverAddr = useAtomValue(serverURL)

  // the connection must live in an effect: creating it while rendering leaks
  // connections (StrictMode renders twice) and closing it on cleanup would
  // leave the second effect run with a dead EventSource
  useEffect(() => {
    let source: EventSource | null = null
    let reconnectTimer: number | null = null
    let closed = false

    const connect = () => {
      if (closed) return

      reconnectTimer = null
      source = new EventSource(`${serverAddr}/log/sse`)

      source.onopen = () => setConnected(true)

      source.addEventListener('log', event => {
        let line: string
        try {
          line = JSON.parse((event as MessageEvent<string>).data)
        } catch {
          return
        }

        setLogBuffer(buffer => [...buffer, line].slice(-MAX_LINES))
      })

      source.onerror = () => {
        setConnected(false)

        // EventSource retries on its own unless the stream failed for good
        // (e.g. the endpoint answered with a non 2xx status)
        if (source?.readyState === EventSource.CLOSED && !closed) {
          reconnectTimer = window.setTimeout(connect, RECONNECT_DELAY)
        }
      }
    }

    connect()

    return () => {
      closed = true
      source?.close()

      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
    }
  }, [serverAddr])

  useEffect(() => {
    boxRef.current?.scrollTo(0, boxRef.current.scrollHeight)
  }, [logBuffer])

  const logEntryStyle = (data: string) => {
    const sx = {}

    if (data.includes("level=ERROR")) {
      return { ...sx, color: 'red' }
    }
    if (data.includes("level=WARN")) {
      return { ...sx, color: 'orange' }
    }

    return sx
  }

  return (

    <div
      ref={boxRef}
      style={{
        fontFamily: 'Roboto Mono',
        height: '70.5vh',
        overflowY: 'auto',
        overflowX: 'auto',
        fontSize: '13.5px',
        fontWeight: '600',
        backgroundColor: 'black',
        color: 'white',
        padding: '0.5rem',
        borderRadius: '0.25rem'
      }}
    >
      <div style={{ opacity: 0.6 }}>{connected ? '已连接' : '连接中…'}</div>

      {logBuffer.length === 0 && <div>{"正在等待日志…"}</div>}

      {logBuffer.map((log, idx) => (
        <div key={idx} style={logEntryStyle(log)}>
          {log}
        </div>
      ))}
    </div>

  )
}

export default LogTerminal
