import http from './http'
import type {
  AuthResponse, UserView, SpaceView, MemberView, WhiteboardView,
  CanvasObjectView, CanvasObjectRequest, MindmapNodeView, MindmapNodeRequest,
  OperationLogView
} from '@/types'

export const authApi = {
  register: (body: { username: string; email: string; password: string; displayName?: string }) =>
    http.post<AuthResponse>('/auth/register', body).then((r) => r.data),
  login: (body: { username: string; password: string }) =>
    http.post<AuthResponse>('/auth/login', body).then((r) => r.data),
  me: () => http.get<UserView>('/users/me').then((r) => r.data),
  searchUsers: (q: string) => http.get<UserView[]>('/users/search', { params: { q } }).then((r) => r.data)
}

export const spaceApi = {
  list: (search?: string) =>
    http.get<SpaceView[]>('/spaces', { params: search ? { search } : {} }).then((r) => r.data),
  create: (body: { name: string; description?: string }) =>
    http.post<SpaceView>('/spaces', body).then((r) => r.data),
  get: (id: number) => http.get<SpaceView>(`/spaces/${id}`).then((r) => r.data),
  update: (id: number, body: { name: string; description?: string }) =>
    http.put<SpaceView>(`/spaces/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/spaces/${id}`).then((r) => r.data),
  listMembers: (id: number) => http.get<MemberView[]>(`/spaces/${id}/members`).then((r) => r.data),
  invite: (id: number, body: { userId: number; role: string }) =>
    http.post<MemberView>(`/spaces/${id}/members`, body).then((r) => r.data),
  updateMember: (id: number, userId: number, role: string) =>
    http.put(`/spaces/${id}/members/${userId}`, { role }).then((r) => r.data),
  removeMember: (id: number, userId: number) =>
    http.delete(`/spaces/${id}/members/${userId}`).then((r) => r.data)
}

export const whiteboardApi = {
  listInSpace: (spaceId: number) =>
    http.get<WhiteboardView[]>(`/spaces/${spaceId}/whiteboards`).then((r) => r.data),
  create: (spaceId: number, body: { title: string; background?: string }) =>
    http.post<WhiteboardView>(`/spaces/${spaceId}/whiteboards`, body).then((r) => r.data),
  get: (id: number) => http.get<WhiteboardView>(`/whiteboards/${id}`).then((r) => r.data),
  update: (id: number, body: { title: string; background?: string }) =>
    http.put<WhiteboardView>(`/whiteboards/${id}`, body).then((r) => r.data),
  remove: (id: number) => http.delete(`/whiteboards/${id}`).then((r) => r.data),

  // Canvas objects
  listObjects: (id: number) =>
    http.get<CanvasObjectView[]>(`/whiteboards/${id}/objects`).then((r) => r.data),
  upsertObject: (id: number, body: CanvasObjectRequest) =>
    http.put<CanvasObjectView>(`/whiteboards/${id}/objects/${body.objectUid}`, body).then((r) => r.data),
  deleteObject: (id: number, objectUid: string) =>
    http.delete(`/whiteboards/${id}/objects/${objectUid}`).then((r) => r.data),

  // Mindmap nodes
  listNodes: (id: number) =>
    http.get<MindmapNodeView[]>(`/whiteboards/${id}/nodes`).then((r) => r.data),
  upsertNode: (id: number, body: MindmapNodeRequest) =>
    http.put<MindmapNodeView>(`/whiteboards/${id}/nodes/${body.nodeUid}`, body).then((r) => r.data),
  deleteNode: (id: number, nodeUid: string) =>
    http.delete(`/whiteboards/${id}/nodes/${nodeUid}`).then((r) => r.data),

  // Operation logs
  listOperations: (id: number) =>
    http.get<OperationLogView[]>(`/whiteboards/${id}/operations`).then((r) => r.data)
}
