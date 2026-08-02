export interface UserView {
  id: number
  username: string
  email: string
  displayName: string
  avatarColor: string
  createdAt: string
}

export interface AuthResponse {
  token: string
  user: UserView
}

export interface SpaceView {
  id: number
  name: string
  description: string | null
  ownerId: number
  role: string
  createdAt: string
  updatedAt: string
}

export interface MemberView {
  id: number
  userId: number
  username: string
  displayName: string
  avatarColor: string
  role: string
  joinedAt: string
}

export interface WhiteboardView {
  id: number
  spaceId: number
  title: string
  background: string
  createdAt: string
  updatedAt: string
}

export interface CanvasObjectView {
  id: number
  whiteboardId: number
  objectUid: string
  type: string
  layerIndex: number
  locked: boolean
  hidden: boolean
  data: Record<string, any>
  createdBy: number | null
  createdAt: string
  updatedAt: string
}

export interface CanvasObjectRequest {
  objectUid: string
  type: string
  layerIndex?: number
  locked?: boolean
  hidden?: boolean
  data: Record<string, any>
}

export interface MindmapNodeView {
  id: number
  whiteboardId: number
  nodeUid: string
  parentUid: string | null
  text: string
  collapsed: boolean
  layout: string
  style: Record<string, any> | null
  orderIndex: number
  createdAt: string
  updatedAt: string
}

export interface MindmapNodeRequest {
  nodeUid: string
  parentUid?: string | null
  text?: string
  collapsed?: boolean
  layout?: string
  style?: Record<string, any> | null
  orderIndex?: number
}

export interface OperationLogView {
  id: number
  whiteboardId: number
  userId: number | null
  seq: number
  opType: string
  payload: Record<string, any>
  createdAt: string
}

export interface RealtimeMessage {
  type: string
  whiteboardId: number | null
  userId: number | null
  username: string | null
  avatarColor: string | null
  payload: Record<string, any> | null
  timestamp: number | null
}

export interface Presence {
  userId: number
  username: string
  avatarColor: string
}
