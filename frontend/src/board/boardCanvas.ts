import {
  Canvas,
  Color,
  Ellipse,
  IText,
  Line,
  Path,
  PencilBrush,
  Point,
  Rect,
  util,
} from 'fabric'
import type { FabricObject, TPointerEvent, TPointerEventInfo } from 'fabric'
import { useBoardStore } from '../stores/board'
import type { ToolName } from '../stores/board'
import { CUSTOM_PROPS, diffFields, findByUid, layerLabel, pickFields, runtime, serializeObject } from './runtime'
import type { WbObject } from './runtime'
import { persistDelete, persistUpsert } from './persistence'
import {
  addChildNode,
  addSiblingNode,
  deleteMindmapNode,
  detectCollapseClick,
  handleNodeModified,
  handleNodeMoving,
  openNodeModal,
  toggleCollapse,
} from './mindmap'
import { buildNoteGroup, markdownToPlain, openNoteModal, placeNote } from './notes'
import { sendCursorThrottled } from './collab'

const MIN_ZOOM = 0.04
const MAX_ZOOM = 4

function store() {
  return useBoardStore()
}

type TPointerInfo = TPointerEventInfo<TPointerEvent>

/* ---------------- 初始化与销毁 ---------------- */

let cleanupFns: Array<() => void> = []

export function initBoard(canvasEl: HTMLCanvasElement, wrap: HTMLElement) {
  const s = store()
  const canvas = new Canvas(canvasEl, {
    width: wrap.clientWidth,
    height: wrap.clientHeight,
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    stopContextMenu: true,
  })
  s.setCanvas(canvas)
  applyTool(s.activeTool)

  canvas.on('mouse:wheel', onWheel)
  canvas.on('mouse:down', onMouseDown)
  canvas.on('mouse:move', onMouseMove)
  canvas.on('mouse:up', onMouseUp)
  canvas.on('mouse:dblclick', onDblClick)
  canvas.on('object:added', onObjectAdded)
  canvas.on('object:removed', onObjectRemoved)
  canvas.on('object:modified', onObjectModified)
  canvas.on('object:moving', onObjectMoving)
  canvas.on('path:created', onPathCreated)
  const syncSel = () => syncSelection()
  canvas.on('selection:created', syncSel)
  canvas.on('selection:updated', syncSel)
  canvas.on('selection:cleared', () => {
    s.selectedNodeUid = ''
  })

  const onResize = () => {
    if (!wrap.isConnected) return
    canvas.setDimensions({ width: wrap.clientWidth, height: wrap.clientHeight })
    canvas.requestRenderAll()
  }
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  cleanupFns = [
    () => window.removeEventListener('resize', onResize),
    () => window.removeEventListener('keydown', onKeyDown),
    () => window.removeEventListener('keyup', onKeyUp),
  ]
}

export function destroyBoard() {
  cleanupFns.forEach((fn) => fn())
  cleanupFns = []
  const s = store()
  if (s.canvas) {
    void s.canvas.dispose()
  }
  s.setCanvas(null)
  undoStack.length = 0
  redoStack.length = 0
}

/* ---------------- 工具切换 ---------------- */

export function setTool(tool: ToolName) {
  const s = store()
  s.activeTool = tool
  applyTool(tool)
}

function applyTool(tool: ToolName) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  canvas.isDrawingMode = tool === 'brush'
  canvas.selection = tool === 'select'
  canvas.skipTargetFind = tool !== 'select'
  canvas.defaultCursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair'
  if (tool === 'brush') setupBrush()
  canvas.requestRenderAll()
}

export function setupBrush() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const brush = new PencilBrush(canvas)
  const c = new Color(s.brushColor)
  c.setAlpha(s.brushOpacity)
  brush.color = c.toRgba()
  brush.width = s.brushWidth
  canvas.freeDrawingBrush = brush
}

/* ---------------- 缩放与平移 ---------------- */

function onWheel(opt: TPointerEventInfo<WheelEvent>) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const e = opt.e
  e.preventDefault()
  e.stopPropagation()
  let zoom = canvas.getZoom() * 0.999 ** e.deltaY
  zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
  canvas.zoomToPoint(new Point(e.offsetX, e.offsetY), zoom)
  s.zoom = zoom
  s.viewportVersion++
}

export function zoomBy(factor: number) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, canvas.getZoom() * factor))
  canvas.zoomToPoint(new Point(canvas.getWidth() / 2, canvas.getHeight() / 2), zoom)
  s.zoom = zoom
  s.viewportVersion++
}

export function resetZoom() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
  s.zoom = 1
  s.viewportVersion++
}

function scenePoint(canvas: Canvas, e: TPointerEvent): { x: number; y: number } {
  const anyCanvas = canvas as Canvas & {
    getScenePoint?: (ev: TPointerEvent) => Point
  }
  if (typeof anyCanvas.getScenePoint === 'function') {
    const p = anyCanvas.getScenePoint(e)
    return { x: p.x, y: p.y }
  }
  const p = canvas.getPointer(e)
  return { x: p.x, y: p.y }
}

/* ---------------- 鼠标交互 ---------------- */

function onMouseDown(opt: TPointerInfo) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const e = opt.e as MouseEvent
  if (e.button === 2) return
  runtime.downClientX = e.clientX
  runtime.downClientY = e.clientY

  // 思维导图节点折叠钮（mouse:up 时判定是否为点击）
  const collapseUid = detectCollapseClick(opt)
  if (collapseUid) runtime.collapseCandidate = collapseUid

  // 平移：空格 或 平移工具
  if (runtime.spaceDown || s.activeTool === 'pan') {
    runtime.panning = true
    runtime.lastClientX = e.clientX
    runtime.lastClientY = e.clientY
    canvas.setCursor('grabbing')
    canvas.selection = false
    return
  }

  // 修改前快照（撤销用）
  const target = opt.target as WbObject | undefined
  if (target && s.activeTool === 'select' && !target.wbType?.startsWith('mindmap')) {
    runtime.beforeSnapshot = target.toObject(CUSTOM_PROPS) as Record<string, unknown>
    runtime.beforeUid = target.uid || ''
    runtime.beforeZIndex = canvas.getObjects().indexOf(target)
  }

  const pointer = scenePoint(canvas, e)
  switch (s.activeTool) {
    case 'rect':
    case 'ellipse':
    case 'line':
    case 'arrow':
      startShape(s.activeTool, pointer)
      break
    case 'text':
      placeText(pointer)
      break
    case 'note':
      placeNote(pointer)
      setTool('select')
      break
    default:
      break
  }
}

function onMouseMove(opt: TPointerInfo) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const e = opt.e as MouseEvent

  if (runtime.panning) {
    const vpt = canvas.viewportTransform
    vpt[4] += e.clientX - runtime.lastClientX
    vpt[5] += e.clientY - runtime.lastClientY
    runtime.lastClientX = e.clientX
    runtime.lastClientY = e.clientY
    canvas.requestRenderAll()
    s.viewportVersion++
    return
  }

  const pointer = scenePoint(canvas, e)
  if (runtime.drawing) {
    updateShape(runtime.drawing, pointer)
    canvas.requestRenderAll()
    return
  }
  sendCursorThrottled(pointer.x, pointer.y)
}

function onMouseUp(opt: TPointerInfo) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const e = opt.e as MouseEvent

  if (runtime.panning) {
    runtime.panning = false
    canvas.setCursor(s.activeTool === 'pan' ? 'grab' : 'default')
    canvas.selection = s.activeTool === 'select'
    return
  }

  // 折叠钮：仅当基本没有位移时视为点击
  if (runtime.collapseCandidate) {
    const uid = runtime.collapseCandidate
    runtime.collapseCandidate = ''
    const moved = Math.hypot(e.clientX - runtime.downClientX, e.clientY - runtime.downClientY)
    if (moved < 5) {
      void toggleCollapse(uid)
      return
    }
  }

  const obj = runtime.drawing
  if (obj) {
    runtime.drawing = null
    const uid = obj.uid || ''
    const kind = obj.wbType || ''
    const w = (obj as unknown as { width?: number }).width ?? 0
    const h = (obj as unknown as { height?: number }).height ?? 0
    const degenerate =
      kind === 'rect' || kind === 'ellipse' ? w < 4 || h < 4 : Math.max(w, h) < 4
    if (degenerate) {
      canvas.remove(obj) // object:removed 中因 draftUids 跳过
      runtime.draftUids.delete(uid)
      return
    }
    runtime.draftUids.delete(uid)
    obj.setCoords()
    canvas.setActiveObject(obj)
    broadcastAdd(obj)
    canvas.requestRenderAll()
  }
}

function onDblClick(opt: TPointerInfo) {
  const t = opt.target as WbObject | undefined
  if (!t) return
  if (t.wbType === 'note' && t.uid) {
    openNoteModal(t)
  } else if (t.wbType === 'mindmap-node' && t.uid) {
    openNodeModal(t.uid)
  }
}

/* ---------------- 图形拖绘 ---------------- */

function fillWithAlpha(hex: string, alpha: number): string {
  const c = new Color(hex)
  c.setAlpha(alpha)
  return c.toRgba()
}

function startShape(kind: string, p: { x: number; y: number }) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const color = s.brushColor
  const uid = crypto.randomUUID()
  let obj: WbObject
  if (kind === 'rect') {
    obj = new Rect({
      left: p.x,
      top: p.y,
      width: 1,
      height: 1,
      fill: fillWithAlpha(color, 0.15),
      stroke: color,
      strokeWidth: 2,
    }) as WbObject
  } else if (kind === 'ellipse') {
    obj = new Ellipse({
      left: p.x,
      top: p.y,
      rx: 0.5,
      ry: 0.5,
      fill: fillWithAlpha(color, 0.15),
      stroke: color,
      strokeWidth: 2,
    }) as WbObject
  } else if (kind === 'line') {
    obj = new Line([p.x, p.y, p.x, p.y], {
      stroke: color,
      strokeWidth: 3,
      strokeLineCap: 'round',
    }) as WbObject
  } else {
    obj = new Path(arrowPath(p, p), {
      stroke: color,
      strokeWidth: 3,
      fill: '',
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      objectCaching: false,
    }) as WbObject
  }
  obj.uid = uid
  obj.wbType = kind
  runtime.draftUids.add(uid)
  runtime.drawing = obj
  runtime.drawStart = p
  canvas.add(obj)
}

function updateShape(obj: WbObject, p: { x: number; y: number }) {
  const start = runtime.drawStart
  const kind = obj.wbType
  if (kind === 'rect') {
    obj.set({
      left: Math.min(start.x, p.x),
      top: Math.min(start.y, p.y),
      width: Math.abs(p.x - start.x),
      height: Math.abs(p.y - start.y),
    })
  } else if (kind === 'ellipse') {
    obj.set({
      left: Math.min(start.x, p.x),
      top: Math.min(start.y, p.y),
      rx: Math.abs(p.x - start.x) / 2,
      ry: Math.abs(p.y - start.y) / 2,
    })
  } else if (kind === 'line') {
    obj.set({ x2: p.x, y2: p.y })
  } else if (kind === 'arrow') {
    // 重算箭头路径：替换 Path 对象
    const canvas = store().canvas
    if (!canvas) return
    canvas.remove(obj)
    const np = new Path(arrowPath(start, p), {
      stroke: (obj as unknown as { stroke?: string }).stroke,
      strokeWidth: 3,
      fill: '',
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      objectCaching: false,
    }) as WbObject
    np.uid = obj.uid
    np.wbType = 'arrow'
    runtime.drawing = np
    canvas.add(np)
  }
}

function arrowPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const ang = Math.atan2(b.y - a.y, b.x - a.x)
  const hl = 14
  const h1x = b.x - hl * Math.cos(ang - Math.PI / 7)
  const h1y = b.y - hl * Math.sin(ang - Math.PI / 7)
  const h2x = b.x - hl * Math.cos(ang + Math.PI / 7)
  const h2y = b.y - hl * Math.sin(ang + Math.PI / 7)
  return `M ${a.x} ${a.y} L ${b.x} ${b.y} M ${b.x} ${b.y} L ${h1x} ${h1y} M ${b.x} ${b.y} L ${h2x} ${h2y}`
}

function placeText(p: { x: number; y: number }) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const t = new IText('输入文本', {
    left: p.x,
    top: p.y,
    fontSize: 20,
    fill: s.brushColor,
    fontFamily: 'Arial, "Microsoft YaHei", sans-serif',
  }) as WbObject
  t.uid = crypto.randomUUID()
  t.wbType = 'text'
  canvas.add(t)
  canvas.setActiveObject(t)
  ;(t as IText).enterEditing()
  setTool('select')
}

/* ---------------- 对象事件：广播 + 持久化 + 撤销 ---------------- */

function shouldSkipObject(obj: WbObject | undefined): boolean {
  if (!obj || !obj.uid) return true
  if (runtime.draftUids.has(obj.uid)) return true
  const w = obj.wbType
  return w === 'mindmap-node' || w === 'mindmap-edge'
}

function onObjectAdded(e: { target?: FabricObject }) {
  if (runtime.applyingRemote || runtime.loading || runtime.suppress) return
  const obj = e.target as WbObject | undefined
  if (shouldSkipObject(obj)) return
  broadcastAdd(obj as WbObject)
}

function onObjectRemoved(e: { target?: FabricObject }) {
  if (runtime.applyingRemote || runtime.loading || runtime.suppress) return
  const obj = e.target as WbObject | undefined
  if (shouldSkipObject(obj)) return
  const s = store()
  runtime.sendOp('OBJECT_REMOVED', { objectUid: obj?.uid })
  persistDelete(s.boardId, (obj as WbObject).uid as string)
  const pend = runtime.pendingRemovals.find((p) => p.uid === (obj as WbObject).uid)
  if (pend) {
    pushUndo({ kind: 'remove', uid: pend.uid, json: pend.json, zIndex: pend.zIndex })
  }
  refreshLayers()
}

function onObjectModified(e: { target?: FabricObject }) {
  if (runtime.applyingRemote || runtime.loading || runtime.suppress) return
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const target = e.target as WbObject | undefined
  if (!target) return
  if (target.wbType === 'mindmap-edge') return
  if (target.wbType === 'mindmap-node') {
    void handleNodeModified(target)
    return
  }
  // 多选变换：逐个广播，不记录撤销
  if (target.type === 'activeSelection') {
    const children = (target as unknown as { getObjects: () => FabricObject[] }).getObjects()
    for (const child of children as WbObject[]) {
      if (!child.uid || child.wbType?.startsWith('mindmap')) continue
      broadcastUpdate(child)
    }
    refreshLayers()
    return
  }
  if (!target.uid) return
  const before = runtime.beforeUid === target.uid ? runtime.beforeSnapshot : null
  const after = target.toObject(CUSTOM_PROPS) as Record<string, unknown>
  if (before) {
    // 计算字段级差异：撤销只回放本次修改的字段，广播按字段合并，不覆盖他人修改
    const fields = diffFields(before, after)
    if (fields.length) {
      pushUndo({
        kind: 'modify',
        uid: target.uid,
        fields,
        before: pickFields(before, fields),
        after: pickFields(after, fields),
        zBefore: runtime.beforeZIndex,
        zAfter: canvas.getObjects().indexOf(target),
      })
      broadcastUpdate(target, fields)
    }
  } else {
    broadcastUpdate(target)
  }
  runtime.beforeSnapshot = null
  runtime.beforeUid = ''
  runtime.beforeZIndex = -1
}

function onObjectMoving(e: { target?: FabricObject }) {
  const target = e.target as WbObject | undefined
  if (target?.wbType === 'mindmap-node' && target.uid) {
    handleNodeMoving(target.uid)
  }
}

function onPathCreated(e: { path: FabricObject }) {
  if (runtime.applyingRemote || runtime.loading || runtime.suppress) return
  const path = e.path as WbObject
  path.uid = crypto.randomUUID()
  path.wbType = 'path'
  broadcastAdd(path)
}

export function broadcastAdd(obj: WbObject) {
  const s = store()
  const canvas = s.canvas
  if (!canvas || !obj.uid) return
  const rec = serializeObject(canvas, obj)
  runtime.sendOp('OBJECT_ADDED', rec)
  persistUpsert(s.boardId, rec)
  pushUndo({ kind: 'add', uid: rec.objectUid, json: rec.payload, zIndex: rec.zIndex })
  refreshLayers()
}

export function broadcastUpdate(obj: WbObject, changedFields?: string[]) {
  const s = store()
  const canvas = s.canvas
  if (!canvas || !obj.uid) return
  const rec = serializeObject(canvas, obj)
  if (changedFields && changedFields.length) rec.changedFields = changedFields
  runtime.sendOp('OBJECT_UPDATED', rec)
  persistUpsert(s.boardId, rec)
  refreshLayers()
}

/* ---------------- 删除 ---------------- */

export function deleteSelected() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const actives = canvas
    .getActiveObjects()
    .filter((o) => {
      const w = (o as WbObject).wbType
      return w !== 'mindmap-node' && w !== 'mindmap-edge' && (o as WbObject).uid
    }) as WbObject[]
  if (!actives.length) return
  canvas.discardActiveObject()
  runtime.pendingRemovals = actives.map((o) => ({
    uid: o.uid as string,
    json: o.toObject(CUSTOM_PROPS) as Record<string, unknown>,
    zIndex: canvas.getObjects().indexOf(o),
  }))
  canvas.remove(...actives)
  runtime.pendingRemovals = []
  canvas.requestRenderAll()
}

/* ---------------- 撤销 / 重做 ---------------- */

export type UndoEntry =
  | { kind: 'add'; uid: string; json: Record<string, unknown>; zIndex: number }
  | { kind: 'remove'; uid: string; json: Record<string, unknown>; zIndex: number }
  | {
      /** 修改撤销：仅记录本次变更字段的旧值/新值，回放时打字段级补丁而非整对象覆盖 */
      kind: 'modify'
      uid: string
      fields: string[]
      before: Record<string, unknown>
      after: Record<string, unknown>
      zBefore: number
      zAfter: number
    }

const undoStack: UndoEntry[] = []
const redoStack: UndoEntry[] = []

export function pushUndo(entry: UndoEntry) {
  if (runtime.suppress) return
  undoStack.push(entry)
  if (undoStack.length > 200) undoStack.shift()
  redoStack.length = 0
  syncUndoFlags()
}

function syncUndoFlags() {
  const s = store()
  s.canUndo = undoStack.length > 0
  s.canRedo = redoStack.length > 0
}

export function moveToIndex(canvas: Canvas, obj: FabricObject, index: number) {
  const max = canvas.getObjects().length - 1
  const idx = Math.max(0, Math.min(index, max))
  const anyCanvas = canvas as Canvas & {
    moveObjectTo?: (o: FabricObject, i: number) => void
    _objects?: FabricObject[]
  }
  if (typeof anyCanvas.moveObjectTo === 'function') {
    anyCanvas.moveObjectTo(obj, idx)
  } else if (Array.isArray(anyCanvas._objects)) {
    const arr = anyCanvas._objects
    const i = arr.indexOf(obj)
    if (i >= 0) {
      arr.splice(i, 1)
      arr.splice(idx, 0, obj)
    }
  }
}

async function enlivenAt(json: Record<string, unknown>, zIndex: number): Promise<WbObject | null> {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return null
  const objs = await util.enlivenObjects([json])
  const obj = objs[0] as WbObject | undefined
  if (!obj) return null
  canvas.add(obj)
  if (zIndex >= 0) moveToIndex(canvas, obj, zIndex)
  return obj
}

async function applyAdd(json: Record<string, unknown>, zIndex: number) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = await enlivenAt(json, zIndex)
  if (!obj || !obj.uid) return
  const rec = serializeObject(canvas, obj)
  runtime.sendOp('OBJECT_ADDED', rec)
  persistUpsert(s.boardId, rec)
  canvas.requestRenderAll()
}

async function applyRemove(uid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (obj) canvas.remove(obj)
  runtime.sendOp('OBJECT_REMOVED', { objectUid: uid })
  persistDelete(s.boardId, uid)
  canvas.requestRenderAll()
}

/**
 * 字段级修改补丁（撤销/重做用）：
 * 只回写本次操作变更过的字段，其他字段保持现状 —— 他人对这些字段的并发修改不受影响。
 * 补丁作为一条新的 OBJECT_UPDATED 广播（携带 baseVersion 与 changedFields），
 * 与服务端字段级合并规则一致：撤销是一条新操作，而不是历史回滚。
 * 便签等组合对象的子对象结构（_objects 字段）无法用 obj.set 打补丁，
 * 此时以「当前对象序列化 + 补丁字段」整体重建，未变更字段（含他人并发修改）保持现状。
 */
async function applyModifyPatch(uid: string, values: Record<string, unknown>, fields: string[], zIndex: number) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (!obj) return // 对象已被他人删除，补丁无从应用

  if (obj.wbType === 'note') {
    // 便签：markdown/配色变化需重建卡片（文本子对象），仅按补丁字段取新值，
    // 位置等其他字段保持当前值 —— 他人对便签的并发移动不受影响
    const md = (values.markdown as string | undefined) ?? obj.markdown ?? ''
    const color = (values.noteColor as string | undefined) ?? obj.noteColor ?? 'yellow'
    const center = obj.getCenterPoint()
    const version = obj.version
    canvas.remove(obj)
    const ng = buildNoteGroup(uid, center, color, md, markdownToPlain(md))
    ng.version = version
    canvas.add(ng)
    if (zIndex >= 0) moveToIndex(canvas, ng, zIndex)
    const rec = serializeObject(canvas, ng)
    rec.changedFields = fields
    runtime.sendOp('OBJECT_UPDATED', rec)
    persistUpsert(s.boardId, rec)
    canvas.requestRenderAll()
    return
  }

  let target = obj
  if (fields.includes('_objects')) {
    const merged = obj.toObject(CUSTOM_PROPS) as Record<string, unknown>
    Object.assign(merged, values)
    const version = obj.version
    canvas.remove(obj)
    const rebuilt = (await util.enlivenObjects([merged]))[0] as WbObject | undefined
    if (!rebuilt) return
    rebuilt.uid = uid
    rebuilt.version = version
    canvas.add(rebuilt)
    target = rebuilt
  } else {
    obj.set(values)
    obj.setCoords()
  }
  if (zIndex >= 0) moveToIndex(canvas, target, zIndex)
  const rec = serializeObject(canvas, target)
  rec.changedFields = fields
  runtime.sendOp('OBJECT_UPDATED', rec)
  persistUpsert(s.boardId, rec)
  canvas.requestRenderAll()
}

export async function undo() {
  const entry = undoStack.pop()
  if (!entry) return
  runtime.suppress = true
  try {
    if (entry.kind === 'add') await applyRemove(entry.uid)
    else if (entry.kind === 'remove') await applyAdd(entry.json, entry.zIndex)
    else await applyModifyPatch(entry.uid, entry.before, entry.fields, entry.zBefore)
    redoStack.push(entry)
  } finally {
    runtime.suppress = false
    syncUndoFlags()
    refreshLayers()
  }
}

export async function redo() {
  const entry = redoStack.pop()
  if (!entry) return
  runtime.suppress = true
  try {
    if (entry.kind === 'add') await applyAdd(entry.json, entry.zIndex)
    else if (entry.kind === 'remove') await applyRemove(entry.uid)
    else await applyModifyPatch(entry.uid, entry.after, entry.fields, entry.zAfter)
    undoStack.push(entry)
  } finally {
    runtime.suppress = false
    syncUndoFlags()
    refreshLayers()
  }
}

/* ---------------- 图层面板 ---------------- */

export function refreshLayers() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) {
    s.layers = []
    return
  }
  const objs = canvas.getObjects().filter((o) => {
    const w = (o as WbObject).wbType
    return (o as WbObject).uid && w !== 'mindmap-node' && w !== 'mindmap-edge'
  }) as WbObject[]
  s.layers = objs
    .slice()
    .reverse()
    .map((o) => ({
      uid: o.uid as string,
      label: layerLabel(o),
      locked: o.selectable === false,
      hidden: o.visible === false,
    }))
}

export function moveLayer(uid: string, dir: 1 | -1) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (!obj) return
  const anyCanvas = canvas as Canvas & {
    bringObjectForward?: (o: FabricObject) => void
    sendObjectBackwards?: (o: FabricObject) => void
  }
  if (dir > 0) {
    if (typeof anyCanvas.bringObjectForward === 'function') anyCanvas.bringObjectForward(obj)
  } else {
    if (typeof anyCanvas.sendObjectBackwards === 'function') anyCanvas.sendObjectBackwards(obj)
  }
  canvas.requestRenderAll()
  broadcastUpdate(obj)
  refreshLayers()
}

export function toggleLock(uid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (!obj) return
  const locked = obj.selectable !== false
  if (locked) {
    obj.selectable = false
    obj.evented = false
    if (canvas.getActiveObject() === obj) canvas.discardActiveObject()
  } else {
    obj.selectable = true
    obj.evented = true
  }
  canvas.requestRenderAll()
  broadcastUpdate(obj)
  refreshLayers()
}

export function toggleHidden(uid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (!obj) return
  obj.visible = !obj.visible
  if (!obj.visible && canvas.getActiveObject() === obj) canvas.discardActiveObject()
  canvas.requestRenderAll()
  broadcastUpdate(obj)
  refreshLayers()
}

export function selectLayer(uid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const obj = findByUid(canvas, uid)
  if (!obj || obj.selectable === false || obj.visible === false) return
  canvas.setActiveObject(obj)
  canvas.requestRenderAll()
}

/* ---------------- 键盘 ---------------- */

function isEditableTarget(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null
  if (!t) return false
  const tag = t.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable
}

function onKeyDown(e: KeyboardEvent) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return

  if (e.code === 'Space' && !isEditableTarget(e)) {
    if (!e.repeat) {
      runtime.spaceDown = true
      canvas.setCursor('grab')
      canvas.selection = false
      canvas.discardActiveObject()
      canvas.requestRenderAll()
    }
    e.preventDefault()
    return
  }
  if (isEditableTarget(e)) return
  const activeObj = canvas.getActiveObject() as WbObject | undefined
  if (activeObj && (activeObj as unknown as { isEditing?: boolean }).isEditing) return

  const key = e.key.toLowerCase()
  if ((e.ctrlKey || e.metaKey) && key === 'z' && !e.shiftKey) {
    e.preventDefault()
    void undo()
    return
  }
  if ((e.ctrlKey || e.metaKey) && (key === 'y' || (key === 'z' && e.shiftKey))) {
    e.preventDefault()
    void redo()
    return
  }
  if (e.key === 'Tab' && activeObj?.wbType === 'mindmap-node' && activeObj.uid) {
    e.preventDefault()
    void addChildNode(activeObj.uid)
    return
  }
  if (e.key === 'Enter' && activeObj?.wbType === 'mindmap-node' && activeObj.uid) {
    e.preventDefault()
    void addSiblingNode(activeObj.uid)
    return
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault()
    if (activeObj?.wbType === 'mindmap-node' && activeObj.uid) {
      void deleteMindmapNode(activeObj.uid)
    } else {
      deleteSelected()
    }
  }
}

function onKeyUp(e: KeyboardEvent) {
  if (e.code === 'Space') {
    const s = store()
    const canvas = s.canvas
    runtime.spaceDown = false
    if (canvas) {
      canvas.setCursor(s.activeTool === 'pan' ? 'grab' : 'default')
      canvas.selection = s.activeTool === 'select'
      canvas.requestRenderAll()
    }
  }
}

function syncSelection() {
  const s = store()
  const t = s.canvas?.getActiveObject() as WbObject | undefined
  s.selectedNodeUid = t?.wbType === 'mindmap-node' ? t.uid || '' : ''
}
