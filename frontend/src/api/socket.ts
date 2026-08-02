import { Client, type IMessage } from '@stomp/stompjs'
import type { RealtimeMessage } from '@/types'

/**
 * Wraps a native-WebSocket STOMP client for a single whiteboard room.
 * Uses the browser's native WebSocket (no SockJS, no Socket.IO).
 *
 * Authentication: the JWT is sent as a STOMP `Authorization` connect header.
 * The server authenticates the CONNECT frame, authorizes SUBSCRIBE/SEND against
 * whiteboard membership, and stamps the broadcast identity itself — so this
 * client no longer sends a self-reported userId/username/avatarColor.
 */
export class CollabSocket {
  private client: Client | null = null
  private whiteboardId: number
  private handler: (msg: RealtimeMessage) => void
  private token: string
  private connected = false

  constructor(whiteboardId: number, token: string, handler: (msg: RealtimeMessage) => void) {
    this.whiteboardId = whiteboardId
    this.token = token
    this.handler = handler
  }

  connect(onReady?: () => void, onError?: (reason: string) => void): void {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${proto}://${window.location.host}/ws`

    this.client = new Client({
      // Force the native WebSocket implementation.
      webSocketFactory: () => new WebSocket(url),
      // JWT presented on the STOMP CONNECT frame for server-side authentication.
      connectHeaders: { Authorization: `Bearer ${this.token}` },
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        this.connected = true
        this.client?.subscribe(`/topic/whiteboard/${this.whiteboardId}`, (message: IMessage) => {
          try {
            this.handler(JSON.parse(message.body) as RealtimeMessage)
          } catch {
            /* ignore malformed frames */
          }
        })
        onReady?.()
      },
      // Raised when the server rejects the CONNECT (e.g. bad/missing token) or
      // an unauthorized SUBSCRIBE/SEND.
      onStompError: (frame) => {
        onError?.(frame.headers['message'] || 'STOMP 连接被拒绝')
      },
      onWebSocketClose: () => {
        this.connected = false
      }
    })

    this.client.activate()
  }

  private send(suffix: string, msg: Partial<RealtimeMessage>): void {
    if (!this.client || !this.connected) return
    this.client.publish({
      destination: `/app/whiteboard/${this.whiteboardId}/${suffix}`,
      body: JSON.stringify({ whiteboardId: this.whiteboardId, ...msg })
    })
  }

  join(): void {
    this.send('join', { type: 'PRESENCE_JOIN' })
  }

  leave(): void {
    this.send('leave', { type: 'PRESENCE_LEAVE' })
  }

  cursor(x: number, y: number): void {
    this.send('cursor', { type: 'CURSOR', payload: { x, y } })
  }

  operation(type: string, payload: Record<string, any>): void {
    this.send('op', { type, payload })
  }

  disconnect(): void {
    this.client?.deactivate()
    this.connected = false
  }
}
