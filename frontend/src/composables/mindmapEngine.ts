import * as fabric from 'fabric'
import type { MindmapNode } from '@/types'
import type { HistoryEntry } from './useHistory'

export interface MindmapEvent {
  action: 'upsert' | 'delete' | 'layout'
  node?: {
    nodeId: string
    parentId: string | null
    title: string
    layout: string
    collapsed: boolean
    sortOrder: number
  }
  nodeId?: string
  subtree?: MindmapNode[]
  layout?: 'tree' | 'fishbone'
}

interface MindmapNodeData {
  nodeId: string
  title: string
  color: string
  shape: fabric.FabricObject
  text: fabric.IText
  parentId: string | null
  collapsed: boolean
  children: string[]
  level: number
}

const genNodeId = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
    ? crypto.randomUUID()
    : `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export class MindmapEngine {
  private canvas: fabric.Canvas
  private nodes = new Map<string, MindmapNodeData>()
  private edges = new Map<string, fabric.Line>()
  private rootId: string | null = null
  private layout: 'tree' | 'fishbone' = 'tree'
  private onChange: (event: MindmapEvent) => void
  private onHistory?: (entry: HistoryEntry) => void
  private applying = false
  private horizontalGap = 180
  private verticalGap = 70

  constructor(
    canvas: fabric.Canvas,
    onChange: (event: MindmapEvent) => void,
    onHistory?: (entry: HistoryEntry) => void
  ) {
    this.canvas = canvas
    this.onChange = onChange
    this.onHistory = onHistory
  }

  private record(entry: HistoryEntry) {
    if (this.applying) return
    this.onHistory?.(entry)
  }

  createRoot(x: number, y: number): string {
    const id = genNodeId()
    this.rootId = id
    const node = this.renderNode(id, 'Central idea', x, y, 0, '#4f46e5', null)
    this.nodes.set(id, node)
    this.emitUpsert(id)
    this.relayout()
    this.record({
      scope: 'mindmap',
      label: 'Create mind map',
      broadcast: { scope: 'mindmap', action: 'delete', nodeId: id },
      redoBroadcast: {
        scope: 'mindmap', action: 'upsert-many',
        data: { nodes: this.snapshotSubtree(id), parentId: null }
      },
      apply: () => {
        this.applying = true
        if (!this.nodes.has(id)) {
          const restored = this.renderNode(id, node.title, 0, 0, 0, node.color, null)
          this.nodes.set(id, restored)
          this.rootId = id
          this.relayout()
        }
        this.emitUpsert(id)
        this.applying = false
      },
      revert: () => {
        this.applying = true
        this.deleteRecursive(id)
        this.rootId = null
        this.relayout()
        this.onChange({ action: 'delete', nodeId: id, subtree: [] })
        this.applying = false
      }
    })
    return id
  }

  addChild(parentId: string): string | null {
    const parent = this.nodes.get(parentId)
    if (!parent) return null
    const id = genNodeId()
    const palette = ['#0891b2', '#db2777', '#16a34a', '#ea580c', '#7c3aed']
    const color = palette[parent.level % palette.length]
    const node = this.renderNode(id, 'New topic', 0, 0, parent.level + 1, color, parentId)
    this.nodes.set(id, node)
    parent.children.push(id)
    this.relayout()
    this.emitUpsert(id)
    this.emitUpsert(parentId)

    const newNode = node
    this.record({
      scope: 'mindmap',
      label: 'Add node',
      broadcast: { scope: 'mindmap', action: 'delete', nodeId: id },
      redoBroadcast: {
        scope: 'mindmap', action: 'upsert-many',
        data: { nodes: this.snapshotSubtree(id), parentId }
      },
      apply: () => {
        this.applying = true
        if (!this.nodes.has(id)) {
          const restored = this.renderNode(id, newNode.title, 0, 0, newNode.level, newNode.color, parentId)
          this.nodes.set(id, restored)
          const p = this.nodes.get(parentId)
          if (p && !p.children.includes(id)) p.children.push(id)
          this.relayout()
        }
        this.emitUpsert(id)
        this.applying = false
      },
      revert: () => {
        this.applying = true
        this.deleteRecursive(id)
        const p = this.nodes.get(parentId)
        if (p) p.children = p.children.filter(c => c !== id)
        this.relayout()
        this.onChange({ action: 'delete', nodeId: id, subtree: [] })
        this.applying = false
      }
    })
    return id
  }

  addSibling(nodeId: string): string | null {
    const node = this.nodes.get(nodeId)
    if (!node || !node.parentId) return null
    return this.addChild(node.parentId)
  }

  deleteNode(nodeId: string) {
    const node = this.nodes.get(nodeId)
    if (!node || nodeId === this.rootId) return
    const parentId = node.parentId
    const subtree = this.snapshotSubtree(nodeId)
    const parent = parentId ? this.nodes.get(parentId) : null

    this.deleteRecursive(nodeId)
    if (parent && parentId) {
      parent.children = parent.children.filter(c => c !== nodeId)
      this.emitUpsert(parentId)
    }
    this.relayout()
    this.onChange({ action: 'delete', nodeId, subtree })

    this.record({
      scope: 'mindmap',
      label: 'Delete node',
      broadcast: { scope: 'mindmap', action: 'upsert-many', data: { nodes: subtree, parentId } },
      redoBroadcast: { scope: 'mindmap', action: 'delete', nodeId },
      apply: () => {
        this.applying = true
        if (this.nodes.has(nodeId)) this.deleteRecursive(nodeId)
        if (parentId) {
          const p = this.nodes.get(parentId)
          if (p) p.children = p.children.filter(c => c !== nodeId)
        }
        this.relayout()
        this.onChange({ action: 'delete', nodeId, subtree: [] })
        this.applying = false
      },
      revert: () => {
        this.applying = true
        this.restoreSubtree(subtree, parentId)
        this.relayout()
        this.applying = false
      }
    })
  }

  toggleCollapse(nodeId: string) {
    const node = this.nodes.get(nodeId)
    if (!node) return
    const prev = node.collapsed
    node.collapsed = !prev
    this.relayout()
    this.emitUpsert(nodeId)
    this.record({
      scope: 'mindmap',
      label: node.collapsed ? 'Collapse node' : 'Expand node',
      broadcast: {
        scope: 'mindmap', action: 'set-collapsed',
        data: { nodeId, collapsed: prev }
      },
      redoBroadcast: {
        scope: 'mindmap', action: 'set-collapsed',
        data: { nodeId, collapsed: !prev }
      },
      apply: () => { this.setCollapseState(nodeId, !prev) },
      revert: () => { this.setCollapseState(nodeId, prev) }
    })
  }

  private setCollapseState(nodeId: string, collapsed: boolean) {
    this.applying = true
    const node = this.nodes.get(nodeId)
    if (node) {
      node.collapsed = collapsed
      this.relayout()
      this.emitUpsert(nodeId)
    }
    this.applying = false
  }

  setLayout(layout: 'tree' | 'fishbone') {
    const prev = this.layout
    if (prev === layout) return
    this.layout = layout
    this.relayout()
    this.onChange({ action: 'layout', layout })
    this.record({
      scope: 'mindmap',
      label: `Layout: ${layout}`,
      broadcast: { scope: 'mindmap', action: 'layout', layout: prev },
      redoBroadcast: { scope: 'mindmap', action: 'layout', layout },
      apply: () => { this.applyLayout(layout) },
      revert: () => { this.applyLayout(prev) }
    })
  }

  private applyLayout(layout: 'tree' | 'fishbone') {
    this.applying = true
    this.layout = layout
    this.relayout()
    this.onChange({ action: 'layout', layout })
    this.applying = false
  }

  setTitle(nodeId: string, title: string) {
    const node = this.nodes.get(nodeId)
    if (!node) return
    const prev = node.title
    if (prev === title) return
    node.title = title
    node.text.set('text', title)
    this.canvas.requestRenderAll()
    this.emitUpsert(nodeId)
    this.record({
      scope: 'mindmap',
      label: 'Rename node',
      broadcast: {
        scope: 'mindmap', action: 'set-title',
        data: { nodeId, title: prev }
      },
      redoBroadcast: {
        scope: 'mindmap', action: 'set-title',
        data: { nodeId, title }
      },
      apply: () => this.setTitleState(nodeId, title),
      revert: () => this.setTitleState(nodeId, prev)
    })
  }

  private setTitleState(nodeId: string, title: string) {
    this.applying = true
    const node = this.nodes.get(nodeId)
    if (node) {
      node.title = title
      node.text.set('text', title)
      this.canvas.requestRenderAll()
      this.emitUpsert(nodeId)
    }
    this.applying = false
  }

  getNodeIdFromObject(obj: any): string | null {
    return obj?.mindmapNodeId || null
  }

  getRootId() {
    return this.rootId
  }

  private renderNode(
    nodeId: string, title: string, x: number, y: number,
    level: number, color: string, parentId: string | null
  ): MindmapNodeData {
    const isRoot = level === 0
    const width = isRoot ? 160 : 140
    const height = isRoot ? 56 : 44
    const rect = new fabric.Rect({
      left: x, top: y, width, height,
      fill: color, rx: 10, ry: 10,
      stroke: 'rgba(0,0,0,0.15)', strokeWidth: 1,
      originX: 'center', originY: 'center',
      selectable: true,
      evented: true,
      lockMovementX: true,
      lockMovementY: true,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      hasControls: false,
      hasBorders: true,
      padding: 4,
      shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.15)', blur: 6, offsetY: 2 })
    } as any)
    const text = new fabric.IText(title, {
      left: x, top: y,
      fontSize: isRoot ? 16 : 14,
      fill: '#ffffff',
      originX: 'center', originY: 'center',
      textAlign: 'center',
      width: width - 20,
      editable: true,
      selectable: false,
      evented: false,
      lockMovementX: true,
      lockMovementY: true,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      hasControls: false,
      hasBorders: false
    })
    ;(rect as any).mindmapNodeId = nodeId
    ;(text as any).mindmapNodeId = nodeId
    ;(rect as any).isMindmapObject = true
    ;(text as any).isMindmapObject = true
    const startEdit = () => {
      this.canvas.setActiveObject(text)
      text.enterEditing()
      text.selectAll()
    }
    rect.on('mousedblclick', startEdit)
    text.on('editing:exited', () => {
      this.canvas.setActiveObject(rect)
      this.setTitle(nodeId, text.text || '')
    })
    this.canvas.add(rect)
    this.canvas.add(text)
    rect.setCoords()
    text.setCoords()
    return {
      nodeId, title, color, shape: rect, text,
      parentId, collapsed: false, children: [], level
    }
  }

  private emitUpsert(nodeId: string) {
    if (this.applying) return
    const node = this.nodes.get(nodeId)
    if (!node) return
    this.onChange({
      action: 'upsert',
      node: {
        nodeId: node.nodeId,
        parentId: node.parentId,
        title: node.title,
        layout: this.layout,
        collapsed: node.collapsed,
        sortOrder: node.level
      }
    })
  }

  private snapshotSubtree(nodeId: string): MindmapNode[] {
    const result: MindmapNode[] = []
    const walk = (id: string, parentId: string | null) => {
      const node = this.nodes.get(id)
      if (!node) return
      result.push({
        nodeId: node.nodeId,
        parentId,
        title: node.title,
        layout: this.layout,
        collapsed: node.collapsed,
        sortOrder: node.level
      })
      node.children.forEach(c => walk(c, id))
    }
    walk(nodeId, this.nodes.get(nodeId)?.parentId ?? null)
    return result
  }

  private restoreSubtree(nodes: MindmapNode[], parentId: string | null) {
    if (nodes.length === 0) return
    const byId = new Map(nodes.map(n => [n.nodeId, n]))
    const childrenOf = new Map<string | null, MindmapNode[]>()
    nodes.forEach(n => {
      const arr = childrenOf.get(n.parentId) || []
      arr.push(n)
      childrenOf.set(n.parentId, arr)
    })

    const build = (n: MindmapNode, level: number) => {
      const palette = ['#4f46e5', '#0891b2', '#db2777', '#16a34a', '#ea580c', '#7c3aed']
      const color = palette[Math.min(level, palette.length - 1)]
      const restored = this.renderNode(n.nodeId, n.title, 0, 0, level, color, n.parentId)
      restored.collapsed = n.collapsed
      this.nodes.set(n.nodeId, restored)
      const kids = childrenOf.get(n.nodeId) || []
      kids.forEach(k => {
        restored.children.push(k.nodeId)
        build(k, level + 1)
      })
      this.onChange({
        action: 'upsert',
        node: {
          nodeId: n.nodeId,
          parentId: n.parentId,
          title: n.title,
          layout: this.layout,
          collapsed: n.collapsed,
          sortOrder: level
        }
      })
    }

    const roots = childrenOf.get(parentId) || nodes.filter(n => n.parentId === parentId)
    roots.forEach(r => {
      const depth = this.nodes.get(parentId || '')?.level ?? -1
      build(r, depth + 1)
      if (parentId) {
        const p = this.nodes.get(parentId)
        if (p && !p.children.includes(r.nodeId)) p.children.push(r.nodeId)
      }
    })
    this.relayout()
  }

  private deleteRecursive(nodeId: string) {
    const node = this.nodes.get(nodeId)
    if (!node) return
    node.children.forEach(c => this.deleteRecursive(c))
    this.canvas.remove(node.shape)
    this.canvas.remove(node.text)
    const edge = this.edges.get(nodeId)
    if (edge) {
      this.canvas.remove(edge)
      this.edges.delete(nodeId)
    }
    this.nodes.delete(nodeId)
  }

  private relayout() {
    if (!this.rootId) return
    if (this.layout === 'tree') {
      this.layoutTree(this.rootId, 200, 300, 0)
    } else {
      this.layoutFishbone(this.rootId, 200, 300, 0, 'right')
    }
    this.drawEdges()
    this.canvas.requestRenderAll()
  }

  private layoutTree(nodeId: string, x: number, y: number, level: number): { bottom: number } {
    const node = this.nodes.get(nodeId)!
    node.level = level
    const visibleChildren = node.collapsed ? [] : node.children
    if (visibleChildren.length === 0) {
      this.setNodePosition(nodeId, x, y)
      return { bottom: y }
    }
    const childY: number[] = []
    let currentY = y - (this.subtreeHeight(nodeId) / 2)
    visibleChildren.forEach(childId => {
      const childHeight = this.subtreeHeight(childId)
      const cy = currentY + childHeight / 2
      childY.push(cy)
      this.layoutTree(childId, x + this.horizontalGap, cy, level + 1)
      currentY += childHeight
    })
    const centerY = childY.length > 0
      ? (childY[0] + childY[childY.length - 1]) / 2
      : y
    this.setNodePosition(nodeId, x, centerY)
    return { bottom: currentY }
  }

  private subtreeHeight(nodeId: string): number {
    const node = this.nodes.get(nodeId)!
    const visibleChildren = node.collapsed ? [] : node.children
    if (visibleChildren.length === 0) return this.verticalGap
    return visibleChildren.reduce((sum, c) => sum + this.subtreeHeight(c), 0)
  }

  private layoutFishbone(nodeId: string, x: number, y: number, level: number, side: 'left' | 'right') {
    const node = this.nodes.get(nodeId)!
    node.level = level
    this.setNodePosition(nodeId, x, y)
    const visibleChildren = node.collapsed ? [] : node.children
    const offsetX = this.horizontalGap * (side === 'right' ? 1 : -1)
    visibleChildren.forEach((childId, i) => {
      const offsetY = (i - (visibleChildren.length - 1) / 2) * this.verticalGap
      this.layoutFishbone(childId, x + offsetX, y + offsetY, level + 1, side)
    })
  }

  private setNodePosition(nodeId: string, x: number, y: number) {
    const node = this.nodes.get(nodeId)
    if (!node) return
    node.shape.set({ left: x, top: y })
    node.shape.setCoords()
    node.text.set({ left: x, top: y })
    node.text.setCoords()
  }

  private drawEdges() {
    this.edges.forEach(edge => this.canvas.remove(edge))
    this.edges.clear()
    this.nodes.forEach(node => {
      if (node.parentId) {
        const parent = this.nodes.get(node.parentId)
        if (parent) {
          const line = new fabric.Line(
            [parent.shape.left!, parent.shape.top!, node.shape.left!, node.shape.top!],
            {
              stroke: '#9ca3af',
              strokeWidth: 2,
              selectable: false,
              evented: false
            }
          )
          ;(line as any).mindmapEdge = true
          this.canvas.add(line)
          this.canvas.sendObjectToBack(line)
          this.edges.set(node.nodeId, line)
        }
      }
    })
  }

  applyRemoteUpsert(node: MindmapNode) {
    this.applying = true
    let existing = this.nodes.get(node.nodeId)
    if (existing) {
      existing.parentId = node.parentId
      existing.title = node.title
      existing.collapsed = node.collapsed
      existing.level = node.sortOrder
      existing.text.set('text', node.title)
      if (node.parentId && !existing.parentId) {
        existing.parentId = node.parentId
      }
    } else {
      const palette = ['#4f46e5', '#0891b2', '#db2777', '#16a34a', '#ea580c', '#7c3aed']
      const color = palette[Math.min(node.sortOrder, palette.length - 1)]
      const created = this.renderNode(node.nodeId, node.title, 0, 0, node.sortOrder, color, node.parentId)
      created.collapsed = node.collapsed
      this.nodes.set(node.nodeId, created)
      if (!node.parentId) {
        this.rootId = node.nodeId
      } else if (this.nodes.has(node.parentId)) {
        const parent = this.nodes.get(node.parentId)!
        if (!parent.children.includes(node.nodeId)) parent.children.push(node.nodeId)
      }
    }
    if (node.layout) this.layout = node.layout as 'tree' | 'fishbone'
    this.relayout()
    this.applying = false
  }

  applyRemoteDelete(nodeId: string) {
    this.applying = true
    if (this.nodes.has(nodeId)) {
      const node = this.nodes.get(nodeId)!
      if (node.parentId) {
        const parent = this.nodes.get(node.parentId)
        if (parent) parent.children = parent.children.filter(c => c !== nodeId)
      }
      this.deleteRecursive(nodeId)
      this.relayout()
    }
    this.applying = false
  }

  applyRemoteLayout(layout: 'tree' | 'fishbone') {
    this.applying = true
    this.layout = layout
    this.relayout()
    this.applying = false
  }

  applyRemoteSetTitle(nodeId: string, title: string) {
    this.applying = true
    const node = this.nodes.get(nodeId)
    if (node) {
      node.title = title
      node.text.set('text', title)
      this.canvas.requestRenderAll()
    }
    this.applying = false
  }

  applyRemoteSetCollapsed(nodeId: string, collapsed: boolean) {
    this.applying = true
    const node = this.nodes.get(nodeId)
    if (node) {
      node.collapsed = collapsed
      this.relayout()
    }
    this.applying = false
  }

  applyRemoteUpsertMany(nodes: MindmapNode[]) {
    nodes.forEach(n => this.applyRemoteUpsert(n))
  }

  loadFromData(nodes: MindmapNode[]) {
    if (nodes.length === 0) return
    nodes.forEach(n => {
      if (!this.nodes.has(n.nodeId)) {
        const color = n.parentId ? '#0891b2' : '#4f46e5'
        const node = this.renderNode(n.nodeId, n.title, 0, 0, 0, color, n.parentId)
        node.collapsed = n.collapsed
        node.level = n.sortOrder
        this.nodes.set(n.nodeId, node)
        if (!n.parentId) this.rootId = n.nodeId
      } else {
        const existing = this.nodes.get(n.nodeId)!
        existing.parentId = n.parentId
        existing.title = n.title
        existing.collapsed = n.collapsed
        existing.text.set('text', n.title)
      }
    })
    this.nodes.forEach(node => {
      if (node.parentId && this.nodes.has(node.parentId)) {
        const parent = this.nodes.get(node.parentId)!
        if (!parent.children.includes(node.nodeId)) {
          parent.children.push(node.nodeId)
        }
      }
    })
    if (nodes[0].layout) {
      this.layout = nodes[0].layout as 'tree' | 'fishbone'
    }
    this.relayout()
  }

  getNode(nodeId: string) {
    return this.nodes.get(nodeId)
  }
}
