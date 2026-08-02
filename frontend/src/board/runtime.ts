import type { Canvas, FabricObject } from 'fabric'
import { typeLabel } from '../utils'

/** 带自定义属性的 fabric 对象 */
export type WbObject = FabricObject & {
  uid?: string
  wbType?: string
  noteColor?: string
  markdown?: string
  /** 服务端权威版本号（每次被接受的修改 +1），由协作回声/远端操作维护 */
  version?: number
}

/** 序列化时需要携带的自定义属性 */
export const CUSTOM_PROPS = ['uid', 'wbType', 'noteColor', 'markdown']

/** 跨模块共享的运行时状态（非响应式） */
export const runtime = {
  /** 正在应用远端操作（避免广播回环） */
  applyingRemote: false,
  /** 初始加载中 */
  loading: false,
  /** 抑制广播/持久化/撤销记录（撤销重做、重建场景） */
  suppress: false,
  spaceDown: false,
  panning: false,
  lastClientX: 0,
  lastClientY: 0,
  downClientX: 0,
  downClientY: 0,
  /** 正在拖绘的草稿图形 */
  drawing: null as WbObject | null,
  drawStart: { x: 0, y: 0 },
  draftUids: new Set<string>(),
  /** 修改前的快照（用于撤销） */
  beforeSnapshot: null as Record<string, unknown> | null,
  beforeUid: '',
  beforeZIndex: -1,
  /** 删除前捕获的对象快照 */
  pendingRemovals: [] as { uid: string; json: Record<string, unknown>; zIndex: number }[],
  /** 折叠按钮点击候选（mouse:down 记录，mouse:up 判定） */
  collapseCandidate: '',
  /** 由协作模块注入的 WS 发送函数 */
  sendOp: (_opType: string, _data: unknown): void => {},
}

export function findByUid(canvas: Canvas, uid: string): WbObject | undefined {
  return canvas.getObjects().find((o) => (o as WbObject).uid === uid) as WbObject | undefined
}

export interface SerializedObject {
  objectUid: string
  type: string
  payload: Record<string, unknown>
  zIndex: number
  locked: boolean
  hidden: boolean
  /** 本次修改基于的服务端版本（乐观并发控制） */
  baseVersion?: number
  /** 本次修改的 payload 字段名列表（字段级合并依据） */
  changedFields?: string[]
}

export function serializeObject(canvas: Canvas, obj: WbObject): SerializedObject {
  return {
    objectUid: obj.uid || '',
    type: obj.type,
    payload: obj.toObject(CUSTOM_PROPS) as Record<string, unknown>,
    zIndex: canvas.getObjects().indexOf(obj),
    locked: obj.selectable === false,
    hidden: obj.visible === false,
    baseVersion: obj.version ?? 0,
  }
}

/** 顶层字段 diff：返回 after 相对 before 有变化的字段名 */
export function diffFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const changed: string[] = []
  for (const k of keys) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changed.push(k)
  }
  return changed
}

/** 从对象中挑选指定字段组成新对象 */
export function pickFields(
  obj: Record<string, unknown>,
  fields: string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    if (f in obj) out[f] = obj[f]
  }
  return out
}

/** 图层面板显示名称 */
export function layerLabel(obj: WbObject): string {
  const base = typeLabel(obj.wbType || obj.type)
  let snippet = ''
  const anyObj = obj as unknown as { text?: unknown; _objects?: { text?: unknown }[] }
  if (typeof anyObj.text === 'string') {
    snippet = anyObj.text
  } else if (Array.isArray(anyObj._objects)) {
    const textChild = anyObj._objects.find((c) => typeof c?.text === 'string')
    if (textChild) snippet = String(textChild.text)
  }
  snippet = snippet.replace(/\s+/g, ' ').trim().slice(0, 10)
  return snippet ? `${base}·${snippet}` : base
}
