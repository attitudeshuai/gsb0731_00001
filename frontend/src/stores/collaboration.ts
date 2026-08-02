import { defineStore } from 'pinia'
import { ref } from 'vue'
import { whiteboardSocket } from '@/services/websocket'
import type { CollaboratorInfo, CursorPosition, OperationMessage, OperationLog, UserPresence } from '@/types'
import { whiteboardsApi } from '@/services/api'

// 协作 Store：在线用户、光标、操作历史、WebSocket 连接管理
export const useCollaborationStore = defineStore('collaboration', () => {
  const collaborators = ref<CollaboratorInfo[]>([])
  const cursors = ref<Map<number, CursorPosition>>(new Map())
  const operationHistory = ref<OperationLog[]>([])
  const connected = ref(false)
  const currentWhiteboardId = ref<number | null>(null)
  // 最新接收到的远程操作，供画布组件 watch
  const incomingOperation = ref<OperationMessage | null>(null)
  let currentUserId = 0

  // 连接 WebSocket
  function connect(whiteboardId: number, token: string, userId: number): void {
    currentUserId = userId
    currentWhiteboardId.value = whiteboardId
    whiteboardSocket.connect(token, whiteboardId, {
      onConnect: () => {
        connected.value = true
        whiteboardSocket.sendPresence()
      },
      onDisconnect: () => {
        connected.value = false
      },
      onOperation: (message: OperationMessage) => {
        handleIncomingOperation(message)
      },
      onCursor: (cursor: CursorPosition) => {
        if (cursor.userId !== currentUserId) {
          cursors.value.set(cursor.userId, cursor)
        }
      },
      onPresence: (users: UserPresence[]) => {
        collaborators.value = users
          .filter((u) => u.userId !== currentUserId)
          .map((u) => ({
            userId: u.userId,
            username: u.username,
            displayName: u.displayName,
            avatarColor: u.color,
            joinedAt: new Date().toISOString()
          }))
      },
      onError: () => {
        connected.value = false
      }
    })
  }

  // 处理接收到的操作消息
  function handleIncomingOperation(message: OperationMessage): void {
    if (message.userId === currentUserId) return
    const log: OperationLog = {
      id: Date.now(),
      whiteboardId: currentWhiteboardId.value ?? 0,
      userId: message.userId,
      username: message.username,
      action: message.type,
      details: message.objectId,
      timestamp: message.timestamp
    }
    operationHistory.value.unshift(log)
    if (operationHistory.value.length > 100) {
      operationHistory.value.pop()
    }
    incomingOperation.value = message
  }

  // 发送操作
  function sendOperation(message: OperationMessage): void {
    const payload: OperationMessage = {
      ...message,
      whiteboardId: message.whiteboardId ?? currentWhiteboardId.value ?? undefined
    }
    whiteboardSocket.sendOperation(payload)
    const log: OperationLog = {
      id: Date.now(),
      whiteboardId: currentWhiteboardId.value ?? 0,
      userId: payload.userId,
      username: payload.username,
      action: payload.type,
      details: payload.objectId,
      timestamp: payload.timestamp
    }
    operationHistory.value.unshift(log)
    if (operationHistory.value.length > 100) {
      operationHistory.value.pop()
    }
  }

  // 发送光标位置
  function sendCursor(cursor: CursorPosition): void {
    whiteboardSocket.sendCursor(cursor)
  }

  // 加载操作历史
  async function fetchOperationHistory(whiteboardId: number): Promise<void> {
    operationHistory.value = await whiteboardsApi.listOperationLogs(whiteboardId)
  }

  // 移除断开连接的用户光标
  function removeCursor(userId: number): void {
    cursors.value.delete(userId)
  }

  // 断开连接
  function disconnect(): void {
    whiteboardSocket.disconnect()
    connected.value = false
    collaborators.value = []
    cursors.value.clear()
    currentWhiteboardId.value = null
    incomingOperation.value = null
  }

  return {
    collaborators,
    cursors,
    operationHistory,
    connected,
    currentWhiteboardId,
    incomingOperation,
    connect,
    sendOperation,
    sendCursor,
    fetchOperationHistory,
    removeCursor,
    disconnect
  }
})
