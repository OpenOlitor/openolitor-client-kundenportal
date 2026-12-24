import { create } from 'zustand'
import { getConfig } from './config'
import Cookies from 'js-cookie'
import type { WsEvent, WsCommand } from '@/types'

interface WsState {
  connected: boolean
  disconnectedFor: number
  showBanner: boolean
  closeReason: string
}

export const useWsStore = create<WsState>(() => ({
  connected: false,
  disconnectedFor: 0,
  showBanner: false,
  closeReason: '',
}))

let ws: WebSocket | null = null
let pingTimer: ReturnType<typeof setInterval> | null = null
let disconnectTimer: ReturnType<typeof setTimeout> | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<(event: WsEvent) => void>()

export function onWsEvent(listener: (event: WsEvent) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function send(cmd: WsCommand) {
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(cmd))
  }
}

function startPing() {
  if (pingTimer) clearInterval(pingTimer)
  pingTimer = setInterval(() => {
    send({ type: 'ClientPing', time: Date.now() })
  }, 90000)
}

function clearDisconnectTimer() {
  if (disconnectTimer) {
    clearTimeout(disconnectTimer)
    disconnectTimer = null
  }
}

function setDisconnected(reason: string) {
  useWsStore.setState({ connected: false, closeReason: reason })
  clearDisconnectTimer()
  disconnectTimer = setTimeout(() => {
    useWsStore.setState({ showBanner: true })
  }, 10000)
}

function connect() {
  const config = getConfig()
  const url = config.API_WS_URL.replace(/^http/, 'ws')

  ws = new WebSocket(url)

  ws.onopen = () => {
    useWsStore.setState({ connected: true, showBanner: false, closeReason: '' })
    clearDisconnectTimer()
    send({ type: 'HelloServer', client: `reactClient_${__BUILD_NR__}` })
    startPing()
    const token = Cookies.get('XSRF-TOKEN')
    if (token) {
      send({ type: 'Login', token })
    }
  }

  ws.onclose = (event) => {
    useWsStore.setState({ connected: false })
    clearDisconnectTimer()
    setDisconnected(event.reason || `Code ${event.code}`)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(connect, 5000)
  }

  ws.onmessage = (msg) => {
    try {
      const event = JSON.parse(msg.data) as WsEvent
      listeners.forEach((l) => l(event))
    } catch {
      // ignore malformed messages
    }
  }
}

export function startWs() {
  connect()
}

export function stopWs() {
  if (ws) {
    ws.close()
    ws = null
  }
  if (pingTimer) clearInterval(pingTimer)
  if (reconnectTimer) clearTimeout(reconnectTimer)
  clearDisconnectTimer()
}

export function wsLogin(token: string) {
  send({ type: 'Login', token })
}

export function wsLogout() {
  send({ type: 'Logout' })
}
