import { Client } from '@stomp/stompjs'
import type { IMessage, StompSubscription } from '@stomp/stompjs'

export interface BoardWsHandlers {
  onOp: (body: Record<string, unknown>) => void
  onCursor: (body: Record<string, unknown>) => void
  onPresence: (body: Record<string, unknown>) => void
  onConnected?: () => void
  onDisconnected?: () => void
}

function safeParse(body: string): Record<string, unknown> | null {
  try {
    return JSON.parse(body) as Record<string, unknown>
  } catch {
    return null
  }
}

export class BoardWsClient {
  private client: Client
  private boardId: string
  private handlers: BoardWsHandlers
  private subs: StompSubscription[] = []

  constructor(boardId: string, handlers: BoardWsHandlers) {
    this.boardId = boardId
    this.handlers = handlers
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${proto}://${location.host}/ws`
    const token = localStorage.getItem('token') || ''

    this.client = new Client({
      webSocketFactory: () => new WebSocket(url),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      onConnect: () => {
        this.subscribeAll()
        this.sendJoin()
        this.handlers.onConnected?.()
      },
      onWebSocketClose: () => {
        this.subs = []
        this.handlers.onDisconnected?.()
      },
    })
  }

  private subscribeAll() {
    this.subs.forEach((s) => {
      try {
        s.unsubscribe()
      } catch {
        /* ignore */
      }
    })
    this.subs = []
    const id = this.boardId
    this.subs.push(
      this.client.subscribe(`/topic/whiteboard.${id}.ops`, (msg: IMessage) => {
        const body = safeParse(msg.body)
        if (body) this.handlers.onOp(body)
      }),
    )
    this.subs.push(
      this.client.subscribe(`/topic/whiteboard.${id}.cursors`, (msg: IMessage) => {
        const body = safeParse(msg.body)
        if (body) this.handlers.onCursor(body)
      }),
    )
    this.subs.push(
      this.client.subscribe(`/topic/whiteboard.${id}.presence`, (msg: IMessage) => {
        const body = safeParse(msg.body)
        if (body) this.handlers.onPresence(body)
      }),
    )
  }

  connect() {
    this.client.activate()
  }

  disconnect() {
    this.subs = []
    void this.client.deactivate()
  }

  private publish(destination: string, body: unknown) {
    if (!this.client.connected) return
    this.client.publish({
      destination,
      body: body === undefined || body === null ? '' : JSON.stringify(body),
    })
  }

  sendOp(opType: string, data: unknown) {
    this.publish(`/app/whiteboard/${this.boardId}/op`, { opType, data })
  }

  sendCursor(x: number, y: number) {
    this.publish(`/app/whiteboard/${this.boardId}/cursor`, { x, y })
  }

  sendJoin() {
    this.publish(`/app/whiteboard/${this.boardId}/join`, null)
  }

  get connected(): boolean {
    return this.client.connected
  }
}
