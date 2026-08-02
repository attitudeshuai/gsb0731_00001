import type {
  AuthResponse, Space, SpaceDetail, Member, Whiteboard,
  CanvasSnapshot, CanvasObject, MindmapNode
} from '@/types'

const TOKEN_KEY = 'wb_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(url, { ...options, headers })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const body = await res.json()
      message = body.message || message
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  register: (data: { username: string; email: string; password: string; displayName?: string }) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { username: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  me: () => request<any>('/api/auth/me'),

  listSpaces: (q?: string) =>
    request<Space[]>(`/api/spaces${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  createSpace: (data: { name: string; description?: string }) =>
    request<Space>('/api/spaces', { method: 'POST', body: JSON.stringify(data) }),

  getSpace: (id: number) => request<SpaceDetail>(`/api/spaces/${id}`),

  updateSpace: (id: number, data: Partial<{ name: string; description: string }>) =>
    request<Space>(`/api/spaces/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteSpace: (id: number) =>
    request<void>(`/api/spaces/${id}`, { method: 'DELETE' }),

  inviteMember: (spaceId: number, data: { usernameOrEmail: string; role?: string }) =>
    request<Member>(`/api/spaces/${spaceId}/members`, { method: 'POST', body: JSON.stringify(data) }),

  removeMember: (spaceId: number, userId: number) =>
    request<void>(`/api/spaces/${spaceId}/members/${userId}`, { method: 'DELETE' }),

  listBoards: (spaceId: number) =>
    request<Whiteboard[]>(`/api/spaces/${spaceId}/whiteboards`),

  createBoard: (spaceId: number, data: { title: string }) =>
    request<Whiteboard>(`/api/spaces/${spaceId}/whiteboards`, { method: 'POST', body: JSON.stringify(data) }),

  getBoard: (spaceId: number, boardId: number) =>
    request<Whiteboard>(`/api/spaces/${spaceId}/whiteboards/${boardId}`),

  updateBoard: (spaceId: number, boardId: number, data: Partial<{ title: string; thumbnail: string }>) =>
    request<Whiteboard>(`/api/spaces/${spaceId}/whiteboards/${boardId}`, { method: 'PUT', body: JSON.stringify(data) }),

  deleteBoard: (spaceId: number, boardId: number) =>
    request<void>(`/api/spaces/${spaceId}/whiteboards/${boardId}`, { method: 'DELETE' }),

  getSnapshot: (boardId: number) =>
    request<CanvasSnapshot>(`/api/whiteboards/${boardId}/canvas`),

  upsertObject: (boardId: number, objectId: string, data: Partial<CanvasObject>) =>
    request<CanvasObject>(`/api/whiteboards/${boardId}/objects/${objectId}`, {
      method: 'PUT', body: JSON.stringify(data)
    }),

  deleteObject: (boardId: number, objectId: string) =>
    request<void>(`/api/whiteboards/${boardId}/objects/${objectId}`, { method: 'DELETE' }),

  upsertNode: (boardId: number, nodeId: string, data: Partial<MindmapNode>) =>
    request<MindmapNode>(`/api/whiteboards/${boardId}/mindmap/${nodeId}`, {
      method: 'PUT', body: JSON.stringify(data)
    }),

  deleteNode: (boardId: number, nodeId: string) =>
    request<void>(`/api/whiteboards/${boardId}/mindmap/${nodeId}`, { method: 'DELETE' }),

  getHistory: (boardId: number, limit = 50) =>
    request<any[]>(`/api/whiteboards/${boardId}/history?limit=${limit}`)
}
