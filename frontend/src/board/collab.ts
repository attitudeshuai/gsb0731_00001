import { Canvas, util } from 'fabric'
import { http } from '../api/http'
import { useAuthStore } from '../stores/auth'
import { useBoardStore } from '../stores/board'
import { BoardWsClient } from '../ws/client'
import type { OpMessage, OperationRecord, WhiteboardObject } from '../types'
import { colorFor } from '../utils'
import { diffFields, findByUid, runtime, CUSTOM_PROPS } from './runtime'
import type { WbObject } from './runtime'
import { moveToIndex, refreshLayers } from './boardCanvas'
import { reloadMindmap } from './mindmap'

let socket: BoardWsClient | null = null
let lastCursorSent = 0
let opsTimer: ReturnType<typeof setTimeout> | null = null
let pruneTimer: ReturnType<typeof setInterval> | null = null

function boardStore() {
  return useBoardStore()
}

function authStore() {
  return useAuthStore()
}

/* ---------------- 连接生命周期 ---------------- */

export function setupCollab(boardId: string) {
  runtime.sendOp = (opType, data) => socket?.sendOp(opType, data)
  socket = new BoardWsClient(boardId, {
    onOp: (body) => void handleOp(body as unknown as OpMessage),
    onCursor: (body) => handleCursor(body as unknown as { username: string; x: number; y: number }),
    onPresence: (body) => {
      const users = (body as { users?: string[] }).users
      boardStore().onlineUsers = Array.isArray(users) ? users : []
    },
    onConnected: () => {
      if (hasConnectedOnce) void resync(boardId)
      hasConnectedOnce = true
    },
  })
  socket.connect()
  pruneTimer = setInterval(pruneCursors, 1000)
}

let hasConnectedOnce = false

export function teardownCollab() {
  socket?.disconnect()
  socket = null
  runtime.sendOp = () => {}
  hasConnectedOnce = false
  if (pruneTimer) {
    clearInterval(pruneTimer)
    pruneTimer = null
  }
  if (opsTimer) {
    clearTimeout(opsTimer)
    opsTimer = null
  }
}

/** 断线重连后全量同步，避免漏消息 */
async function resync(boardId: string) {
  try {
    await reloadObjects(boardId)
    await reloadMindmap()
    await refreshOperations()
  } catch (e) {
    console.error('重连同步失败', e)
  }
}

/* ---------------- 对象加载（初始进入 & 重连共用） ---------------- */

export async function reloadObjects(boardId: string) {
  const s = boardStore()
  const canvas = s.canvas
  if (!canvas) return
  runtime.applyingRemote = true
  try {
    const recs = await http.get<WhiteboardObject[]>(`/whiteboards/${boardId}/objects`)
    recs.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    const olds = canvas.getObjects().filter((o) => {
      const w = (o as WbObject).wbType
      return w !== 'mindmap-node' && w !== 'mindmap-edge'
    })
    if (olds.length) canvas.remove(...olds)
    const objs = await util.enlivenObjects(recs.map((r) => r.payload))
    objs.forEach((raw, i) => {
      const o = raw as WbObject | undefined
      const r = recs[i]
      if (!o || !r) return
      o.uid = r.objectUid
      o.version = r.version ?? 1
      o.selectable = !r.locked
      o.evented = !r.locked
      o.visible = !r.hidden
      canvas.add(o)
    })
    canvas.requestRenderAll()
    refreshLayers()
  } finally {
    runtime.applyingRemote = false
  }
}

/* ---------------- 远端操作应用（版本号 + 字段级合并） ---------------- */

/** 对象操作广播数据结构（服务端合并后的权威数据） */
interface ObjectOpData {
  objectUid?: string
  payload?: Record<string, unknown>
  zIndex?: number
  locked?: boolean
  hidden?: boolean
  version?: number
  changedFields?: string[]
  droppedFields?: string[]
}

/** payload 中不参与画布属性回写的元字段 */
const PATCH_SKIP_KEYS = new Set(['type', 'version', 'uid'])

/** 将 payload 中指定字段回写到本地 fabric 对象（不回写元字段） */
function applyPayloadFields(obj: WbObject, payload: Record<string, unknown>, fields: string[]) {
  const patch: Record<string, unknown> = {}
  for (const f of fields) {
    if (PATCH_SKIP_KEYS.has(f) || !(f in payload)) continue
    patch[f] = payload[f]
  }
  if (Object.keys(patch).length) {
    obj.set(patch)
    obj.setCoords()
  }
}

/** 本地正在编辑（mousedown 后未提交）的对象的待提交字段 */
function pendingLocalFields(canvas: Canvas, uid: string): string[] {
  if (runtime.beforeUid !== uid || !runtime.beforeSnapshot) return []
  const obj = findByUid(canvas, uid)
  if (!obj) return []
  const now = obj.toObject(CUSTOM_PROPS) as Record<string, unknown>
  return diffFields(runtime.beforeSnapshot, now)
}

/** 自己操作的回声：确认版本号；被服务端拒绝的字段回滚到服务端值（后写获胜的对账） */
function handleOwnEcho(canvas: Canvas, d: ObjectOpData) {
  if (!d.objectUid) return
  const obj = findByUid(canvas, d.objectUid)
  if (!obj) return
  runtime.applyingRemote = true
  try {
    if (typeof d.version === 'number') obj.version = d.version
    if (d.droppedFields?.length && d.payload) {
      if (obj.wbType === 'note') {
        // 便签子对象需整体重建才能反映回滚
        void enlivenReplace(canvas, obj, d)
      } else {
        applyPayloadFields(obj, d.payload, d.droppedFields)
        canvas.requestRenderAll()
      }
    }
  } finally {
    runtime.applyingRemote = false
  }
}

/** 用服务端权威 payload 整体替换本地对象（便签等含子对象、补丁无法反映的场景） */
async function enlivenReplace(canvas: Canvas, existing: WbObject, d: ObjectOpData) {
  if (!d.payload) return
  canvas.remove(existing)
  const objs = await util.enlivenObjects([d.payload])
  const obj = objs[0] as WbObject | undefined
  if (!obj) return
  obj.uid = d.objectUid
  obj.version = d.version ?? 1
  obj.selectable = !d.locked
  obj.evented = !d.locked
  obj.visible = d.hidden ? false : d.payload.visible !== false
  canvas.add(obj)
  if (typeof d.zIndex === 'number') moveToIndex(canvas, obj, d.zIndex)
  canvas.requestRenderAll()
}

async function handleOp(msg: OpMessage) {
  const me = authStore().currentUser?.username
  const isOwnEcho = !!(msg.username && me && msg.username === me)
  const s = boardStore()
  const canvas = s.canvas
  if (!canvas) return

  if (msg.opType === 'MINDMAP_CHANGED') {
    if (isOwnEcho) return
    await reloadMindmap()
    scheduleOpsRefresh()
    return
  }

  if (msg.opType === 'OBJECT_ADDED' || msg.opType === 'OBJECT_UPDATED') {
    const d = msg.data as ObjectOpData
    if (!d?.objectUid || !d.payload) return
    if (isOwnEcho) {
      handleOwnEcho(canvas, d)
      scheduleOpsRefresh()
      return
    }
    runtime.applyingRemote = true
    try {
      const existing = findByUid(canvas, d.objectUid)
      if (existing && msg.opType === 'OBJECT_UPDATED' && existing.wbType !== 'note') {
        // 字段级应用：本地正在编辑的字段跳过（等自己的回声对账），其余字段打补丁
        const pending = pendingLocalFields(canvas, d.objectUid)
        const incoming = d.changedFields ?? Object.keys(d.payload)
        const applicable = incoming.filter((f) => !pending.includes(f))
        applyPayloadFields(existing, d.payload, applicable)
        if (typeof d.version === 'number') existing.version = d.version
        existing.selectable = !d.locked
        existing.evented = !d.locked
        if (typeof d.hidden === 'boolean') existing.visible = !d.hidden
        if (typeof d.zIndex === 'number') moveToIndex(canvas, existing, d.zIndex)
        canvas.requestRenderAll()
      } else {
        // 新增、本地不存在、或便签（含文本子对象，需整体重建）：整体实例化
        if (existing) {
          await enlivenReplace(canvas, existing, d)
        } else {
          const objs = await util.enlivenObjects([d.payload])
          const obj = objs[0] as WbObject | undefined
          if (!obj) return
          obj.uid = d.objectUid
          obj.version = d.version ?? 1
          obj.selectable = !d.locked
          obj.evented = !d.locked
          obj.visible = d.hidden ? false : d.payload.visible !== false
          canvas.add(obj)
          if (typeof d.zIndex === 'number') moveToIndex(canvas, obj, d.zIndex)
          canvas.requestRenderAll()
        }
      }
    } catch (e) {
      console.error('应用远端操作失败', e)
    } finally {
      runtime.applyingRemote = false
    }
    refreshLayers()
    scheduleOpsRefresh()
    return
  }

  if (msg.opType === 'OBJECT_REMOVED') {
    if (isOwnEcho) return
    const uid = (msg.data as { objectUid?: string })?.objectUid
    if (!uid) return
    runtime.applyingRemote = true
    try {
      const obj = findByUid(canvas, uid)
      if (obj) canvas.remove(obj)
      canvas.requestRenderAll()
    } finally {
      runtime.applyingRemote = false
    }
    refreshLayers()
    scheduleOpsRefresh()
  }
}

/* ---------------- 光标与在线状态 ---------------- */

export function sendCursorThrottled(x: number, y: number) {
  const now = Date.now()
  if (now - lastCursorSent < 50) return
  lastCursorSent = now
  socket?.sendCursor(Math.round(x), Math.round(y))
}

function handleCursor(c: { username: string; x: number; y: number }) {
  const me = authStore().currentUser?.username
  if (!c.username || c.username === me) return
  const s = boardStore()
  s.cursors = {
    ...s.cursors,
    [c.username]: {
      x: c.x,
      y: c.y,
      color: colorFor(c.username),
      stale: false,
      lastSeen: Date.now(),
    },
  }
}

/** 3 秒无更新淡出，10 秒移除 */
function pruneCursors() {
  const s = boardStore()
  const now = Date.now()
  let changed = false
  const next: typeof s.cursors = {}
  for (const [k, v] of Object.entries(s.cursors)) {
    if (now - v.lastSeen > 10000) {
      changed = true
      continue
    }
    if (now - v.lastSeen > 3000 && !v.stale) {
      next[k] = { ...v, stale: true }
      changed = true
    } else {
      next[k] = v
    }
  }
  if (changed) s.cursors = next
}

/* ---------------- 操作历史 ---------------- */

function scheduleOpsRefresh() {
  if (opsTimer) return
  opsTimer = setTimeout(() => {
    opsTimer = null
    void refreshOperations()
  }, 2000)
}

export async function refreshOperations() {
  const s = boardStore()
  try {
    const ops = await http.get<OperationRecord[]>(`/whiteboards/${s.boardId}/operations`, {
      limit: 100,
    })
    s.operations = (ops || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  } catch (e) {
    console.error('加载操作历史失败', e)
  }
}
