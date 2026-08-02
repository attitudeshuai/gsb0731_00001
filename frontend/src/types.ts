export interface User {
  id: number
  username: string
  email: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface Space {
  id: number
  name: string
  ownerId: number
  createdAt: string
  updatedAt: string
}

export interface SpaceMember {
  userId: number
  username: string
  email: string
  role: string
  joinedAt: string
}

export interface Whiteboard {
  id: number
  spaceId: number
  title: string
  createdBy: number
  createdAt: string
  updatedAt: string
}

export interface WhiteboardObject {
  id: number
  whiteboardId: number
  objectUid: string
  type: string
  payload: Record<string, unknown>
  zIndex: number
  locked: boolean
  hidden: boolean
  version: number
  createdAt: string
  updatedAt: string
}

export interface MindmapNodeStyle {
  x?: number
  y?: number
  fill?: string
  stroke?: string
  fontSize?: number
  [key: string]: unknown
}

export interface MindmapNode {
  id?: number
  whiteboardId?: number
  nodeUid: string
  parentUid: string | null
  content: string
  style: MindmapNodeStyle
  collapsed: boolean
  sortOrder: number
  createdAt?: string
  updatedAt?: string
}

export interface OperationRecord {
  id: number
  whiteboardId: number
  username: string
  opType: string
  payload: unknown
  createdAt: string
}

export interface OpMessage {
  type: string
  opType: string
  data: any
  username: string
  timestamp: number
}

export interface CursorMessage {
  username: string
  x: number
  y: number
}

export interface PresenceMessage {
  type: string
  users: string[]
}
