import { Client, type IMessage } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import { ref, type Ref } from 'vue'
import { getToken } from '@/api/client'
import type { User } from '@/types'

export interface RemoteCursor {
  userId: number
  username: string
  color: string
  x: number
  y: number
}

export interface RemoteOperation {
  opType: string
  objectId: string
  payload: any
  version: number
  userId: number
  username: string
  timestamp: string
}

export function useCollaboration(boardId: number, currentUser: Ref<User | null>) {
  const client = ref<Client | null>(null)
  const cursors = ref<Map<number, RemoteCursor>>(new Map())
  const onlineUsers = ref<Map<number, { userId: number; username: string; color: string }>>(new Map())
  const connected = ref(false)

  function connect(
    onOperation: (op: RemoteOperation) => void,
    onCursor: (c: RemoteCursor) => void,
    onPresence: (p: { userId: number; username: string; color: string; status: string }) => void,
    onRoster: (roster: any[]) => void
  ) {
    const token = getToken()
    const socket = new SockJS(`/ws?token=${token}`)

    const stomp = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000
    })

    stomp.onConnect = () => {
      connected.value = true

      stomp.subscribe(`/topic/board.${boardId}.cursor`, (msg: IMessage) => {
        const data = JSON.parse(msg.body) as RemoteCursor
        if (data.userId !== currentUser.value?.id) {
          cursors.value.set(data.userId, data)
          onCursor(data)
        }
      })

      stomp.subscribe(`/topic/board.${boardId}.operation`, (msg: IMessage) => {
        const data = JSON.parse(msg.body) as RemoteOperation
        if (data.userId !== currentUser.value?.id) {
          onOperation(data)
        }
      })

      stomp.subscribe(`/topic/board.${boardId}.presence`, (msg: IMessage) => {
        const data = JSON.parse(msg.body) as { userId: number; username: string; color: string; status: string }
        if (data.status === 'online') {
          onlineUsers.value.set(data.userId, { userId: data.userId, username: data.username, color: data.color })
        } else {
          onlineUsers.value.delete(data.userId)
        }
        onPresence(data)
      })

      stomp.subscribe(`/topic/board.${boardId}.roster`, (msg: IMessage) => {
        const roster = JSON.parse(msg.body) as any[]
        roster.forEach(u => {
          if (u.userId !== currentUser.value?.id) {
            onlineUsers.value.set(u.userId, u)
          }
        })
        onRoster(roster)
      })

      stomp.publish({ destination: `/app/board/${boardId}/join` })
    }

    stomp.onStompError = (frame) => {
      console.error('STOMP error', frame.headers['message'], frame.body)
    }

    stomp.activate()
    client.value = stomp
  }

  function sendCursor(x: number, y: number) {
    if (!client.value?.connected || !currentUser.value) return
    client.value.publish({
      destination: `/app/board/${boardId}/cursor`,
      body: JSON.stringify({
        x, y, boardId,
        userId: currentUser.value.id,
        username: currentUser.value.username
      })
    })
  }

  function sendOperation(opType: string, objectId: string, payload: any, version: number) {
    if (!client.value?.connected || !currentUser.value) return
    client.value.publish({
      destination: `/app/board/${boardId}/operation`,
      body: JSON.stringify({
        opType, objectId, payload, version,
        userId: currentUser.value.id,
        username: currentUser.value.username
      })
    })
  }

  function leave() {
    if (client.value?.connected) {
      client.value.publish({ destination: `/app/board/${boardId}/leave` })
    }
    if (client.value) {
      client.value.deactivate()
    }
  }

  function removeCursor(userId: number) {
    cursors.value.delete(userId)
  }

  return {
    cursors,
    onlineUsers,
    connected,
    connect,
    sendCursor,
    sendOperation,
    leave,
    removeCursor
  }
}
