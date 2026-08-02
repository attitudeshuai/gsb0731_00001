import axios, { type AxiosInstance, type InternalAxiosRequestConfig, type AxiosResponse } from 'axios'
import type {
  User,
  WhiteboardSpace,
  SpaceMember,
  Whiteboard,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  CreateSpaceRequest,
  InviteMemberRequest,
  CreateWhiteboardRequest,
  SaveWhiteboardRequest,
  OperationLog,
  MindmapNode
} from '@/types'

// 创建 axios 实例，baseURL 为 /api
const apiClient: AxiosInstance = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器：添加 JWT token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token')
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器：处理 401 跳转登录
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// 认证相关 API
export const authApi = {
  login(data: LoginRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/login', data).then((res) => res.data)
  },
  register(data: RegisterRequest): Promise<AuthResponse> {
    return apiClient.post<AuthResponse>('/auth/register', data).then((res) => res.data)
  },
  fetchCurrentUser(): Promise<User> {
    return apiClient.get<User>('/users/me').then((res) => res.data)
  }
}

// 空间相关 API
export const spacesApi = {
  list(): Promise<WhiteboardSpace[]> {
    return apiClient.get<WhiteboardSpace[]>('/spaces').then((res) => res.data)
  },
  get(id: number): Promise<WhiteboardSpace> {
    return apiClient.get<WhiteboardSpace>(`/spaces/${id}`).then((res) => res.data)
  },
  create(data: CreateSpaceRequest): Promise<WhiteboardSpace> {
    return apiClient.post<WhiteboardSpace>('/spaces', data).then((res) => res.data)
  },
  update(id: number, data: Partial<CreateSpaceRequest>): Promise<WhiteboardSpace> {
    return apiClient.put<WhiteboardSpace>(`/spaces/${id}`, data).then((res) => res.data)
  },
  delete(id: number): Promise<void> {
    return apiClient.delete(`/spaces/${id}`).then(() => undefined)
  },
  listMembers(id: number): Promise<SpaceMember[]> {
    return apiClient.get<SpaceMember[]>(`/spaces/${id}/members`).then((res) => res.data)
  },
  inviteMember(id: number, data: InviteMemberRequest): Promise<SpaceMember> {
    return apiClient.post<SpaceMember>(`/spaces/${id}/members`, data).then((res) => res.data)
  },
  removeMember(spaceId: number, userId: number): Promise<void> {
    return apiClient.delete(`/spaces/${spaceId}/members/${userId}`).then(() => undefined)
  }
}

// 白板相关 API
export const whiteboardsApi = {
  listBySpace(spaceId: number): Promise<Whiteboard[]> {
    return apiClient.get<Whiteboard[]>(`/spaces/${spaceId}/whiteboards`).then((res) => res.data)
  },
  get(id: number): Promise<Whiteboard> {
    return apiClient.get<Whiteboard>(`/whiteboards/${id}`).then((res) => res.data)
  },
  create(spaceId: number, data: CreateWhiteboardRequest): Promise<Whiteboard> {
    return apiClient.post<Whiteboard>(`/spaces/${spaceId}/whiteboards`, data).then((res) => res.data)
  },
  saveContent(id: number, data: SaveWhiteboardRequest): Promise<Whiteboard> {
    return apiClient.put<Whiteboard>(`/whiteboards/${id}`, data).then((res) => res.data)
  },
  delete(id: number): Promise<void> {
    return apiClient.delete(`/whiteboards/${id}`).then(() => undefined)
  },
  listOperationLogs(id: number): Promise<OperationLog[]> {
    return apiClient.get<OperationLog[]>(`/whiteboards/${id}/operations`).then((res) => res.data)
  }
}

// 后端思维导图节点实体（nodeData 为 JSON 字符串，坐标字段为 positionX/positionY）
interface MindmapNodeRaw {
  id: number
  whiteboardId: number
  parentId: number | null
  nodeData: string
  positionX: number
  positionY: number
  collapsed: boolean
}

interface MindmapNodeData {
  text?: string
  color?: string
}

function parseNodeData(nodeData: string): MindmapNodeData {
  if (!nodeData) return {}
  try {
    return JSON.parse(nodeData) as MindmapNodeData
  } catch {
    return {}
  }
}

// 后端实体 -> 前端模型
function mapMindmapNode(raw: MindmapNodeRaw): MindmapNode {
  const data = parseNodeData(raw.nodeData)
  return {
    id: String(raw.id),
    whiteboardId: raw.whiteboardId,
    parentId: raw.parentId != null ? String(raw.parentId) : null,
    text: data.text ?? '',
    x: raw.positionX,
    y: raw.positionY,
    color: data.color ?? '#3b82f6',
    collapsed: raw.collapsed
  }
}

// 前端模型 -> 后端请求体
function toMindmapPayload(data: Partial<MindmapNode>) {
  const nodeData: MindmapNodeData = {}
  if (data.text !== undefined) nodeData.text = data.text
  if (data.color !== undefined) nodeData.color = data.color
  return {
    parentId:
      data.parentId !== undefined ? (data.parentId ? Number(data.parentId) : null) : undefined,
    nodeData: JSON.stringify(nodeData),
    positionX: data.x,
    positionY: data.y,
    collapsed: data.collapsed
  }
}

// 思维导图相关 API
export const mindmapApi = {
  list(whiteboardId: number): Promise<MindmapNode[]> {
    return apiClient
      .get<MindmapNodeRaw[]>(`/whiteboards/${whiteboardId}/mindmap/nodes`)
      .then((res) => res.data.map(mapMindmapNode))
  },
  create(whiteboardId: number, data: Partial<MindmapNode>): Promise<MindmapNode> {
    return apiClient
      .post<MindmapNodeRaw>(`/whiteboards/${whiteboardId}/mindmap/nodes`, toMindmapPayload(data))
      .then((res) => mapMindmapNode(res.data))
  },
  update(id: string, data: Partial<MindmapNode>): Promise<MindmapNode> {
    return apiClient
      .put<MindmapNodeRaw>(`/mindmap/nodes/${id}`, toMindmapPayload(data))
      .then((res) => mapMindmapNode(res.data))
  },
  delete(id: string): Promise<void> {
    return apiClient.delete(`/mindmap/nodes/${id}`).then(() => undefined)
  }
}

export default apiClient
