export interface User {
  id: number
  username: string
  displayName: string
  email?: string
  avatarColor: string
  createdAt?: string
}

export interface AuthResponse {
  token: string
  userId: number
  username: string
  displayName: string
  avatarColor: string
}

export interface Space {
  id: number
  name: string
  description: string | null
  ownerId: number
  createdAt: string
  updatedAt: string
}

export interface Member {
  id: number
  userId: number
  username: string
  displayName: string
  avatarColor: string
  role: string
  joinedAt: string
}

export interface SpaceDetail extends Space {
  members?: Member[]
}

export interface Whiteboard {
  id: number
  spaceId: number
  title: string
  thumbnail: string | null
  version: number
  createdBy: number
  createdAt: string
  updatedAt: string
}

export interface CanvasObject {
  id?: number
  objectId: string
  objectType: string
  data: any
  zIndex: number
  locked: boolean
  visible: boolean
}

export interface MindmapNode {
  nodeId: string
  parentId: string | null
  title: string
  layout: string
  collapsed: boolean
  sortOrder: number
}

export interface CanvasSnapshot {
  boardId: number
  version: number
  objects: CanvasObject[]
  mindmap: MindmapNode[]
}
