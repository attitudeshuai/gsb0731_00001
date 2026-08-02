import { Circle, Group, Path, Rect, Text } from 'fabric'
import { http } from '../api/http'
import { useBoardStore } from '../stores/board'
import type { MindmapNode, MindmapNodeStyle } from '../types'
import { findByUid, runtime } from './runtime'
import type { WbObject } from './runtime'

const NODE_GAP_X = 220
const NODE_GAP_Y = 80

let records: MindmapNode[] = []

function store() {
  return useBoardStore()
}

function byUid(uid: string | null | undefined): MindmapNode | undefined {
  return records.find((r) => r.nodeUid === uid)
}

function childrenOf(uid: string): MindmapNode[] {
  return records
    .filter((r) => r.parentUid === uid)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
}

function normalizeStyle(st: unknown): MindmapNodeStyle {
  if (!st) return {}
  if (typeof st === 'string') {
    try {
      return JSON.parse(st) as MindmapNodeStyle
    } catch {
      return {}
    }
  }
  return st as MindmapNodeStyle
}

function nodePos(rec: MindmapNode): { x: number; y: number } {
  const st = normalizeStyle(rec.style)
  return {
    x: typeof st.x === 'number' ? st.x : 300,
    y: typeof st.y === 'number' ? st.y : 300,
  }
}

function nodeBody(rec: MindmapNode) {
  return {
    nodeUid: rec.nodeUid,
    parentUid: rec.parentUid,
    content: rec.content,
    style: normalizeStyle(rec.style),
    collapsed: rec.collapsed,
    sortOrder: rec.sortOrder ?? 0,
  }
}

function broadcastMindmap(data: unknown) {
  runtime.sendOp('MINDMAP_CHANGED', data)
}

async function persistNode(rec: MindmapNode) {
  await http.put(`/whiteboards/${store().boardId}/mindmap-nodes/${rec.nodeUid}`, nodeBody(rec))
}

/* ---------------- 加载与渲染 ---------------- */

export async function loadMindmap() {
  records = []
  const list = await http.get<MindmapNode[]>(`/whiteboards/${store().boardId}/mindmap-nodes`)
  records = (list || []).map((r) => ({ ...r, style: normalizeStyle(r.style) }))
  renderMindmap()
}

export async function reloadMindmap() {
  try {
    await loadMindmap()
  } catch (e) {
    console.error('刷新思维导图失败', e)
  }
}

function isVisible(rec: MindmapNode): boolean {
  let cur: MindmapNode | undefined = rec
  while (cur && cur.parentUid) {
    const parent = byUid(cur.parentUid)
    if (!parent) return true
    if (parent.collapsed) return false
    cur = parent
  }
  return true
}

export function renderMindmap() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const olds = canvas.getObjects().filter((o) => {
    const w = (o as WbObject).wbType
    return w === 'mindmap-node' || w === 'mindmap-edge'
  })
  if (olds.length) canvas.remove(...olds)

  const visible = records.filter((r) => isVisible(r))
  for (const rec of visible) {
    canvas.add(buildNodeGroup(rec))
  }
  for (const rec of visible) {
    if (rec.parentUid && visible.some((v) => v.nodeUid === rec.parentUid)) {
      const edge = buildEdge(rec.nodeUid)
      if (edge) canvas.add(edge)
    }
  }
  s.hasRootNode = records.length > 0
  canvas.requestRenderAll()
}

function buildNodeGroup(rec: MindmapNode): WbObject {
  const st = normalizeStyle(rec.style)
  const fontSize = typeof st.fontSize === 'number' ? st.fontSize : 14
  const fill = typeof st.fill === 'string' ? st.fill : '#ffffff'
  const stroke = typeof st.stroke === 'string' ? st.stroke : '#3b82f6'
  const { x, y } = nodePos(rec)

  const text = new Text(rec.content || '节点', {
    fontSize,
    fill: '#1e293b',
    fontFamily: 'Arial, "Microsoft YaHei", sans-serif',
  })
  const tw = text.width || 60
  const th = text.height || fontSize
  const w = Math.max(120, tw + 36)
  const h = Math.max(44, th + 22)

  const rect = new Rect({
    left: x - w / 2,
    top: y - h / 2,
    width: w,
    height: h,
    rx: 10,
    ry: 10,
    fill,
    stroke,
    strokeWidth: 1.5,
  })
  text.set({ left: x - tw / 2, top: y - th / 2 })

  const toggle = new Circle({
    left: x + w / 2 - 7,
    top: y - 7,
    radius: 7,
    fill: rec.collapsed ? '#fbbf24' : '#e2e8f0',
    stroke: '#94a3b8',
    strokeWidth: 1,
  })
  ;(toggle as unknown as { collapseFor: string }).collapseFor = rec.nodeUid

  const group = new Group([rect, text, toggle], {
    subTargetCheck: true,
    hasControls: false,
    hasBorders: true,
    lockRotation: true,
    hoverCursor: 'move',
  }) as WbObject
  group.uid = rec.nodeUid
  group.wbType = 'mindmap-node'

  // 将 Group 中心归一到 (x, y)
  const b = group.getBoundingRect()
  group.set({
    left: (group.left || 0) + (x - (b.left + b.width / 2)),
    top: (group.top || 0) + (y - (b.top + b.height / 2)),
  })
  group.setCoords()
  return group
}

function nodeAnchors(uid: string): { cx: number; cy: number; hw: number } | null {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return null
  const g = findByUid(canvas, uid)
  if (!g) return null
  const c = g.getCenterPoint()
  const w = (g.width || 120) * (g.scaleX || 1)
  return { cx: c.x, cy: c.y, hw: w / 2 }
}

function buildEdge(childUid: string): WbObject | null {
  const rec = byUid(childUid)
  if (!rec || !rec.parentUid) return null
  const p = nodeAnchors(rec.parentUid)
  const c = nodeAnchors(childUid)
  if (!p || !c) return null
  const x1 = p.cx + p.hw
  const y1 = p.cy
  const x2 = c.cx - c.hw
  const y2 = c.cy
  const dx = Math.max(50, Math.abs(x2 - x1) * 0.5)
  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
  const path = new Path(d, {
    stroke: '#94a3b8',
    strokeWidth: 2,
    fill: '',
    objectCaching: false,
  }) as WbObject
  path.uid = `edge-${childUid}`
  path.wbType = 'mindmap-edge'
  path.selectable = false
  path.evented = false
  return path
}

function replaceEdge(childUid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const old = findByUid(canvas, `edge-${childUid}`)
  if (old) canvas.remove(old)
  const rec = byUid(childUid)
  if (!rec || !rec.parentUid || !isVisible(rec)) return
  const parent = byUid(rec.parentUid)
  if (!parent || !isVisible(parent)) return
  const edge = buildEdge(childUid)
  if (edge) canvas.add(edge)
}

/** 节点拖动过程中实时更新相关连线 */
export function handleNodeMoving(uid: string) {
  replaceEdge(uid)
  for (const child of childrenOf(uid)) {
    replaceEdge(child.nodeUid)
  }
  store().canvas?.requestRenderAll()
}

/* ---------------- 折叠 / 展开 ---------------- */

/** 在 mouse:down 时检测是否点中了节点的折叠钮，返回节点 uid */
export function detectCollapseClick(opt: {
  target?: unknown
  subTargets?: unknown[]
}): string {
  const target = opt.target as WbObject | undefined
  if (!target || target.wbType !== 'mindmap-node') return ''
  const subs = (opt.subTargets || []) as Array<{ collapseFor?: string }>
  const hit = subs.find((o) => o && o.collapseFor)
  return hit?.collapseFor || ''
}

export async function toggleCollapse(uid: string) {
  const rec = byUid(uid)
  if (!rec) return
  rec.collapsed = !rec.collapsed
  try {
    await persistNode(rec)
  } catch (e) {
    console.error('保存折叠状态失败', e)
  }
  renderMindmap()
  broadcastMindmap(rec)
}

/* ---------------- 节点 CRUD ---------------- */

function selectNode(uid: string) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const g = findByUid(canvas, uid)
  if (g) {
    canvas.setActiveObject(g)
    canvas.requestRenderAll()
  }
}

function mergeSaved(rec: MindmapNode, saved: MindmapNode | null): MindmapNode {
  const merged = { ...rec, ...(saved || {}) } as MindmapNode
  merged.style = normalizeStyle(merged.style)
  if (!merged.style.x) merged.style = { ...merged.style, ...normalizeStyle(rec.style) }
  return merged
}

/** 无中心节点时创建（置于视口中心） */
export async function ensureRootNode() {
  const s = store()
  const canvas = s.canvas
  if (!canvas || records.length > 0) return
  const vpt = canvas.viewportTransform
  const z = canvas.getZoom()
  const center = {
    x: (canvas.getWidth() / 2 - vpt[4]) / z,
    y: (canvas.getHeight() / 2 - vpt[5]) / z,
  }
  const rec: MindmapNode = {
    nodeUid: crypto.randomUUID(),
    parentUid: null,
    content: '中心主题',
    style: { x: center.x, y: center.y },
    collapsed: false,
    sortOrder: 0,
  }
  await createNode(rec)
}

async function createNode(rec: MindmapNode) {
  const s = store()
  let saved: MindmapNode | null = null
  try {
    saved = await http.post<MindmapNode>(`/whiteboards/${s.boardId}/mindmap-nodes`, nodeBody(rec))
  } catch (e) {
    console.error('创建思维导图节点失败', e)
  }
  records.push(mergeSaved(rec, saved))
  renderMindmap()
  broadcastMindmap(rec)
  selectNode(rec.nodeUid)
}

export async function addChildNode(parentUid: string) {
  const parent = byUid(parentUid)
  if (!parent) return
  const kids = childrenOf(parentUid)
  const pp = nodePos(parent)
  const rec: MindmapNode = {
    nodeUid: crypto.randomUUID(),
    parentUid,
    content: '分支主题',
    style: { x: pp.x + NODE_GAP_X, y: pp.y + kids.length * NODE_GAP_Y },
    collapsed: false,
    sortOrder: kids.length,
  }
  if (parent.collapsed) {
    parent.collapsed = false
    try {
      await persistNode(parent)
    } catch (e) {
      console.error(e)
    }
  }
  await createNode(rec)
}

export async function addSiblingNode(uid: string) {
  const target = byUid(uid)
  if (!target) return
  const p = nodePos(target)
  if (!target.parentUid) {
    // 根节点没有兄弟：在下方创建另一个中心节点
    const rec: MindmapNode = {
      nodeUid: crypto.randomUUID(),
      parentUid: null,
      content: '中心主题',
      style: { x: p.x, y: p.y + 100 },
      collapsed: false,
      sortOrder: 0,
    }
    await createNode(rec)
    return
  }
  const siblings = childrenOf(target.parentUid)
  const rec: MindmapNode = {
    nodeUid: crypto.randomUUID(),
    parentUid: target.parentUid,
    content: '分支主题',
    style: { x: p.x, y: p.y + NODE_GAP_Y },
    collapsed: false,
    sortOrder: siblings.length,
  }
  await createNode(rec)
}

export async function deleteMindmapNode(uid: string) {
  const s = store()
  const rec = byUid(uid)
  if (!rec) return
  const subtree = new Set<string>([uid])
  let grew = true
  while (grew) {
    grew = false
    for (const r of records) {
      if (r.parentUid && subtree.has(r.parentUid) && !subtree.has(r.nodeUid)) {
        subtree.add(r.nodeUid)
        grew = true
      }
    }
  }
  try {
    await http.del(`/whiteboards/${s.boardId}/mindmap-nodes/${uid}`)
  } catch (e) {
    console.error('删除思维导图节点失败', e)
  }
  records = records.filter((r) => !subtree.has(r.nodeUid))
  s.selectedNodeUid = ''
  renderMindmap()
  broadcastMindmap({ nodeUid: uid, removed: true })
}

/* ---------------- 节点编辑弹窗 ---------------- */

export function openNodeModal(uid: string) {
  const s = store()
  const rec = byUid(uid)
  if (!rec) return
  const st = normalizeStyle(rec.style)
  s.nodeModal.visible = true
  s.nodeModal.nodeUid = uid
  s.nodeModal.content = rec.content || ''
  s.nodeModal.fill = typeof st.fill === 'string' ? st.fill : '#ffffff'
  s.nodeModal.stroke = typeof st.stroke === 'string' ? st.stroke : '#3b82f6'
  s.nodeModal.fontSize = typeof st.fontSize === 'number' ? st.fontSize : 14
}

export async function saveNodeModal() {
  const s = store()
  const m = s.nodeModal
  const rec = byUid(m.nodeUid)
  if (!rec) {
    m.visible = false
    return
  }
  rec.content = m.content
  rec.style = {
    ...normalizeStyle(rec.style),
    fill: m.fill,
    stroke: m.stroke,
    fontSize: m.fontSize,
  }
  try {
    await persistNode(rec)
  } catch (e) {
    console.error('保存节点失败', e)
  }
  renderMindmap()
  broadcastMindmap(rec)
  m.visible = false
}

/* ---------------- 拖拽改父级 ---------------- */

function isDescendant(candidateUid: string, ancestorUid: string): boolean {
  let cur = byUid(candidateUid)
  while (cur && cur.parentUid) {
    if (cur.parentUid === ancestorUid) return true
    cur = byUid(cur.parentUid)
  }
  return false
}

/** 节点拖拽结束：更新坐标，检测是否落在其他节点包围盒内以改父级 */
export async function handleNodeModified(group: WbObject) {
  const s = store()
  const canvas = s.canvas
  if (!canvas || !group.uid) return
  const rec = byUid(group.uid)
  if (!rec) return
  const center = group.getCenterPoint()
  rec.style = { ...normalizeStyle(rec.style), x: center.x, y: center.y }

  let newParent: MindmapNode | null = null
  for (const other of records) {
    if (other.nodeUid === rec.nodeUid || other.nodeUid === rec.parentUid) continue
    if (isDescendant(other.nodeUid, rec.nodeUid)) continue
    if (!isVisible(other)) continue
    const og = findByUid(canvas, other.nodeUid)
    if (!og) continue
    const ob = og.getBoundingRect()
    if (
      center.x >= ob.left &&
      center.x <= ob.left + ob.width &&
      center.y >= ob.top &&
      center.y <= ob.top + ob.height
    ) {
      newParent = other
      break
    }
  }
  if (newParent) {
    rec.parentUid = newParent.nodeUid
    rec.sortOrder = childrenOf(newParent.nodeUid).length
  }

  try {
    await persistNode(rec)
  } catch (e) {
    console.error('保存节点位置失败', e)
  }
  renderMindmap()
  broadcastMindmap(rec)
}

/* ---------------- 自动布局 ---------------- */

async function persistAllNodes() {
  const s = store()
  try {
    await http.post(
      `/whiteboards/${s.boardId}/mindmap-nodes`,
      records.map((r) => nodeBody(r)),
    )
  } catch (e) {
    console.error('批量保存节点失败', e)
  }
  renderMindmap()
  broadcastMindmap(records.map((r) => nodeBody(r)))
}

/** 树形布局：父在左子在右，按深度分层、按叶序排 y */
export async function layoutTree() {
  if (!records.length) return
  const roots = records.filter((r) => !r.parentUid || !byUid(r.parentUid))
  let cursorY = Math.min(...records.map((r) => nodePos(r).y))
  const originX = Math.min(...roots.map((r) => nodePos(r).x))

  const place = (rec: MindmapNode, depth: number): number => {
    const kids = rec.collapsed ? [] : childrenOf(rec.nodeUid)
    const x = originX + depth * NODE_GAP_X
    let y: number
    if (!kids.length) {
      y = cursorY
      cursorY += NODE_GAP_Y
    } else {
      const ys = kids.map((k) => place(k, depth + 1))
      y = ys.reduce((a, b) => a + b, 0) / ys.length
    }
    rec.style = { ...normalizeStyle(rec.style), x, y }
    return y
  }
  for (const r of roots) {
    place(r, 0)
    cursorY += NODE_GAP_Y
  }
  await persistAllNodes()
}

/** 鱼骨布局：中心主干水平，一级分支上下交替斜线排布 */
export async function layoutFishbone() {
  if (!records.length) return
  const root = records.find((r) => !r.parentUid || !byUid(r.parentUid))
  if (!root) return
  const rp = nodePos(root)
  const kids = childrenOf(root.nodeUid)
  kids.forEach((k, i) => {
    const side = i % 2 === 0 ? -1 : 1
    const step = Math.floor(i / 2) + 1
    k.style = { ...normalizeStyle(k.style), x: rp.x + step * 240, y: rp.y + side * 140 }
    placeFishDescendants(k, side)
  })
  await persistAllNodes()
}

function placeFishDescendants(node: MindmapNode, side: number) {
  const kids = childrenOf(node.nodeUid)
  const p = nodePos(node)
  kids.forEach((k, i) => {
    const offset = kids.length === 1 ? 0 : side * (i * 70 - ((kids.length - 1) * 35) / 2)
    k.style = { ...normalizeStyle(k.style), x: p.x + 200, y: p.y + offset }
    placeFishDescendants(k, side)
  })
}
