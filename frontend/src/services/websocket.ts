import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import type { OperationMessage, CursorPosition, UserPresence } from '@/types'

// WebSocket 事件回调类型
export interface WebSocketCallbacks {
  onOperation?: (message: OperationMessage) => void
  onCursor?: (cursor: CursorPosition) => void
  onPresence?: (users: UserPresence[]) => void
  onConnect?: () => void
  onDisconnect?: () => void
  onError?: (error: string) => void
}

// WebSocket 服务类：基于 @stomp/stompjs + SockJS
export class WhiteboardWebSocket {
  private client: Client | null = null
  private whiteboardId: number | null = null
  private subscriptions: StompSubscription[] = []
  private callbacks: WebSocketCallbacks = {}
  private connected = false
  private cursorRafId: number | null = null
  private pendingCursor: CursorPosition | null = null

  // 连接 WebSocket
  connect(token: string, whiteboardId: number, callbacks: WebSocketCallbacks = {}): void {
    this.whiteboardId = whiteboardId
    this.callbacks = callbacks

    const protocol = window.location.protocol === 'https:' ? 'https' : 'http'
    const wsUrl = `${protocol}://${window.location.host}/api/ws?token=${token}`

    this.client = new Client({
      webSocketFactory: () => new SockJS(wsUrl),
      connectHeaders: {
        Authorization: `Bearer ${token}`
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: () => {
        // 静默调试输出
      }
    })

    this.client.onConnect = () => {
      this.connected = true
      this.subscribeToChannels()
      this.callbacks.onConnect?.()
    }

    this.client.onDisconnect = () => {
      this.connected = false
      this.callbacks.onDisconnect?.()
    }

    this.client.onStompError = (frame) => {
      this.callbacks.onError?.(frame.headers['message'] || 'STOMP 错误')
    }

    this.client.onWebSocketError = (evt) => {
      this.callbacks.onError?.(`WebSocket 错误: ${evt.type}`)
    }

    this.client.activate()
  }

  // 订阅白板相关频道
  private subscribeToChannels(): void {
    if (!this.client || !this.client.connected || this.whiteboardId === null) return

    const id = this.whiteboardId

    // 订阅操作广播
    const opSub = this.client.subscribe(`/topic/whiteboard/${id}`, (message: IMessage) => {
      try {
        const data = JSON.parse(message.body) as OperationMessage
        this.callbacks.onOperation?.(data)
      } catch {
        // 忽略解析错误
      }
    })
    this.subscriptions.push(opSub)

    // 订阅光标位置
    const cursorSub = this.client.subscribe(`/topic/whiteboard/${id}/cursor`, (message: IMessage) => {
      try {
        const data = JSON.parse(message.body) as CursorPosition
        this.callbacks.onCursor?.(data)
      } catch {
        // 忽略解析错误
      }
    })
    this.subscriptions.push(cursorSub)

    // 订阅在线用户列表
    const presenceSub = this.client.subscribe(`/topic/whiteboard/${id}/presence`, (message: IMessage) => {
      try {
        const data = JSON.parse(message.body) as UserPresence[]
        this.callbacks.onPresence?.(data)
      } catch {
        // 忽略解析错误
      }
    })
    this.subscriptions.push(presenceSub)
  }

  // 发送画布操作
  sendOperation(message: OperationMessage): void {
    if (!this.client || !this.connected || this.whiteboardId === null) return
    this.client.publish({
      destination: `/app/whiteboard/${this.whiteboardId}/operation`,
      body: JSON.stringify(message)
    })
  }

  // 发送光标位置（使用 requestAnimationFrame 节流）
  sendCursor(cursor: CursorPosition): void {
    this.pendingCursor = cursor
    if (this.cursorRafId !== null) return
    this.cursorRafId = requestAnimationFrame(() => {
      if (this.client && this.connected && this.pendingCursor && this.whiteboardId !== null) {
        this.client.publish({
          destination: `/app/whiteboard/${this.whiteboardId}/cursor`,
          body: JSON.stringify(this.pendingCursor)
        })
      }
      this.cursorRafId = null
      this.pendingCursor = null
    })
  }

  // 发送在线状态
  sendPresence(): void {
    if (!this.client || !this.connected || this.whiteboardId === null) return
    this.client.publish({
      destination: `/app/whiteboard/${this.whiteboardId}/presence`,
      body: JSON.stringify({})
    })
  }

  // 断开连接
  disconnect(): void {
    if (this.cursorRafId !== null) {
      cancelAnimationFrame(this.cursorRafId)
      this.cursorRafId = null
    }
    this.subscriptions.forEach((sub) => {
      try {
        sub.unsubscribe()
      } catch {
        // 忽略取消订阅错误
      }
    })
    this.subscriptions = []
    if (this.client) {
      this.client.deactivate()
      this.client = null
    }
    this.connected = false
    this.whiteboardId = null
    this.callbacks = {}
  }

  isConnected(): boolean {
    return this.connected
  }
}

export const whiteboardSocket = new WhiteboardWebSocket()
