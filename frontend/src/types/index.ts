// 全局 TypeScript 类型定义

// 用户信息
export interface User {
  id: number
  username: string
  email: string
  displayName?: string
  avatarColor?: string
  createdAt: string
}

// 白板空间
export interface WhiteboardSpace {
  id: number
  name: string
  description?: string
  ownerId: number
  createdAt: string
  updatedAt: string
}

// 空间成员
export interface SpaceMember {
  id: number
  spaceId: number
  userId: number
  username: string
  email: string
  displayName?: string
  avatarColor?: string
  role: 'owner' | 'editor' | 'viewer'
  joinedAt: string
}

// 白板
export interface Whiteboard {
  id: number
  spaceId: number
  title: string
  content?: string
  thumbnail?: string
  createdBy: number
  createdAt: string
  updatedAt: string
}

// 画布对象
export interface CanvasObject {
  id: string
  type: string
  data: Record<string, unknown>
  whiteboardId: number
  createdBy: number
  createdAt: string
  updatedAt: string
}

// 思维导图节点
export interface MindmapNode {
  id: string
  whiteboardId: number
  parentId: string | null
  text: string
  x: number
  y: number
  color: string
  collapsed: boolean
  children?: MindmapNode[]
}

// 操作日志
export interface OperationLog {
  id: number
  whiteboardId: number
  userId: number
  username: string
  action: string
  details?: string
  timestamp: string
}

// 认证状态
export interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
}

// 工具类型
export type ToolType =
  | 'select'
  | 'pen'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'text'
  | 'sticky'
  | 'mindmap'

// 光标位置
export interface CursorPosition {
  userId: number
  username: string
  x: number
  y: number
  color: string
}

// 协作者信息
export interface CollaboratorInfo {
  userId: number
  username: string
  displayName?: string
  avatarColor: string
  joinedAt: string
}

// 操作消息
export interface OperationMessage {
  whiteboardId?: number
  type: 'add' | 'modify' | 'remove' | 'clear' | 'full-sync-request'
  userId: number
  username: string
  objectId?: string
  object?: Record<string, unknown>
  version?: number
  timestamp: string
}

// 后端广播的在线用户 Presence 数据
export interface UserPresence {
  whiteboardId: number
  userId: number
  username: string
  displayName?: string
  color: string
}

// 绘制设置
export interface DrawingSettings {
  color: string
  strokeWidth: number
  opacity: number
  fillColor: string
}

// 登录请求
export interface LoginRequest {
  username: string
  password: string
}

// 注册请求
export interface RegisterRequest {
  username: string
  email: string
  password: string
}

// 创建空间请求
export interface CreateSpaceRequest {
  name: string
  description?: string
}

// 邀请成员请求
export interface InviteMemberRequest {
  username: string
  role: 'editor' | 'viewer'
}

// 创建白板请求
export interface CreateWhiteboardRequest {
  title: string
}

// 保存白板内容请求
export interface SaveWhiteboardRequest {
  content: string
}

// JWT 响应
export interface AuthResponse {
  token: string
  user: User
}

// 图层层级
export interface LayerItem {
  id: string
  name: string
  type: string
  visible: boolean
  locked: boolean
}
