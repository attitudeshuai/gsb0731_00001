import { fabric } from 'fabric'

export type ToolName =
  | 'select' | 'pen' | 'rect' | 'circle' | 'line' | 'arrow' | 'text' | 'sticky' | 'pan'

export interface EngineOptions {
  background: string
  onObjectChanged: (obj: fabric.Object, reason: 'add' | 'modify') => void
  onObjectRemoved: (uid: string) => void
  onSelection: (obj: fabric.Object | null) => void
  onMouseMove: (x: number, y: number) => void
  onHistoryChange: (canUndo: boolean, canRedo: boolean) => void
}

/**
 * Encapsulates all Fabric.js canvas interactions for the whiteboard editor:
 * drawing tools, selection/transform, layers, infinite zoom/pan, undo/redo,
 * and export to PNG/SVG.
 *
 * Each fabric object carries a stable `uid` and semantic `wbType` so it can be
 * persisted and synced across clients.
 */
export class CanvasEngine {
  readonly canvas: fabric.Canvas
  private tool: ToolName = 'select'
  private opts: EngineOptions

  // brush/shape drawing state
  private isDown = false
  private origin = { x: 0, y: 0 }
  private draft: fabric.Object | null = null

  // panning state
  private isPanning = false
  private lastPan = { x: 0, y: 0 }

  // undo/redo stacks hold JSON snapshots
  private undoStack: string[] = []
  private redoStack: string[] = []
  private suppressHistory = false

  // When true, all editing interactions are disabled (VIEWER role).
  private readOnly = false

  // stroke defaults
  strokeColor = '#1f2530'
  fillColor = 'transparent'
  strokeWidth = 3
  opacity = 1

  constructor(el: HTMLCanvasElement, opts: EngineOptions) {
    this.opts = opts
    this.canvas = new fabric.Canvas(el, {
      backgroundColor: opts.background,
      preserveObjectStacking: true,
      selection: true
    })
    this.registerEvents()
    this.pushHistory() // initial empty state
  }

  // ---------------- Tool management ----------------

  /**
   * Enables/disables read-only mode. In read-only mode objects are not
   * selectable or movable, drawing is disabled, and only pan/zoom navigation
   * remains available — used to enforce the VIEWER role on the client.
   */
  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly
    const c = this.canvas
    if (readOnly) {
      c.isDrawingMode = false
      c.selection = false
      c.discardActiveObject()
      c.forEachObject((o) => {
        o.selectable = false
        o.evented = false
      })
      c.requestRenderAll()
    }
  }

  setTool(tool: ToolName) {
    // Viewers may only pan; ignore any editing tool selection.
    if (this.readOnly) {
      this.tool = 'pan'
      this.canvas.isDrawingMode = false
      this.canvas.selection = false
      this.canvas.defaultCursor = 'grab'
      this.canvas.requestRenderAll()
      return
    }
    this.tool = tool
    const c = this.canvas
    c.isDrawingMode = tool === 'pen'
    if (tool === 'pen') {
      c.freeDrawingBrush = new fabric.PencilBrush(c)
      c.freeDrawingBrush.color = this.strokeColor
      c.freeDrawingBrush.width = this.strokeWidth
    }
    // Selectable only in select mode.
    const selectable = tool === 'select'
    c.selection = selectable
    c.forEachObject((o) => {
      o.selectable = selectable && !o.lockMovementX
      o.evented = selectable
    })
    c.defaultCursor = tool === 'pan' ? 'grab' : 'default'
    c.requestRenderAll()
  }

  setStroke(color: string) {
    this.strokeColor = color
    if (this.canvas.freeDrawingBrush) this.canvas.freeDrawingBrush.color = color
    const active = this.canvas.getActiveObject()
    if (active) {
      active.set('stroke', color)
      this.canvas.requestRenderAll()
      this.commit(active, 'modify')
    }
  }

  setFill(color: string) {
    this.fillColor = color
    const active = this.canvas.getActiveObject()
    if (active) {
      active.set('fill', color)
      this.canvas.requestRenderAll()
      this.commit(active, 'modify')
    }
  }

  setStrokeWidth(w: number) {
    this.strokeWidth = w
    if (this.canvas.freeDrawingBrush) this.canvas.freeDrawingBrush.width = w
    const active = this.canvas.getActiveObject()
    if (active) {
      active.set('strokeWidth', w)
      this.canvas.requestRenderAll()
      this.commit(active, 'modify')
    }
  }

  setOpacity(o: number) {
    this.opacity = o
    const active = this.canvas.getActiveObject()
    if (active) {
      active.set('opacity', o)
      this.canvas.requestRenderAll()
      this.commit(active, 'modify')
    }
  }

  // ---------------- Event wiring ----------------

  private registerEvents() {
    const c = this.canvas

    c.on('mouse:down', (e) => this.onMouseDown(e))
    c.on('mouse:move', (e) => this.onMouseMoveEvt(e))
    c.on('mouse:up', () => this.onMouseUp())

    // Free-draw path completed.
    c.on('path:created', (e: any) => {
      const path = e.path as fabric.Object
      this.tagObject(path, 'PATH')
      this.pushHistory()
      this.commit(path, 'add')
    })

    // Object transform finished (drag/scale/rotate).
    c.on('object:modified', (e) => {
      if (e.target) {
        this.pushHistory()
        this.commit(e.target, 'modify')
      }
    })

    c.on('selection:created', () => this.opts.onSelection(c.getActiveObject() ?? null))
    c.on('selection:updated', () => this.opts.onSelection(c.getActiveObject() ?? null))
    c.on('selection:cleared', () => this.opts.onSelection(null))

    // Infinite zoom with wheel.
    c.on('mouse:wheel', (opt) => {
      const delta = opt.e.deltaY
      let zoom = c.getZoom()
      zoom *= 0.999 ** delta
      zoom = Math.min(Math.max(zoom, 0.1), 8)
      c.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom)
      opt.e.preventDefault()
      opt.e.stopPropagation()
    })
  }

  private onMouseDown(e: fabric.IEvent<MouseEvent>) {
    const c = this.canvas
    const pointer = c.getPointer(e.e)

    // In read-only mode only panning is permitted.
    if (this.readOnly) {
      this.isPanning = true
      this.lastPan = { x: e.e.clientX, y: e.e.clientY }
      c.defaultCursor = 'grabbing'
      return
    }

    if (this.tool === 'pan') {
      this.isPanning = true
      this.lastPan = { x: e.e.clientX, y: e.e.clientY }
      c.defaultCursor = 'grabbing'
      return
    }
    if (this.tool === 'select' || this.tool === 'pen') return

    this.isDown = true
    this.origin = { x: pointer.x, y: pointer.y }

    if (this.tool === 'text') {
      const text = new fabric.IText('双击编辑文本', {
        left: pointer.x, top: pointer.y, fontSize: 20, fill: this.strokeColor
      })
      this.tagObject(text, 'TEXT')
      c.add(text)
      c.setActiveObject(text)
      this.isDown = false
      this.pushHistory()
      this.commit(text, 'add')
      return
    }
    if (this.tool === 'sticky') {
      const note = this.buildSticky(pointer.x, pointer.y, '#FFF3BF', '便签内容')
      c.add(note)
      c.setActiveObject(note)
      this.isDown = false
      this.pushHistory()
      this.commit(note, 'add')
      return
    }

    // Shape drafts.
    const common = {
      left: pointer.x, top: pointer.y, stroke: this.strokeColor,
      strokeWidth: this.strokeWidth, fill: this.fillColor, opacity: this.opacity
    }
    if (this.tool === 'rect') {
      this.draft = new fabric.Rect({ ...common, width: 1, height: 1 })
    } else if (this.tool === 'circle') {
      this.draft = new fabric.Ellipse({ ...common, rx: 1, ry: 1 })
    } else if (this.tool === 'line') {
      this.draft = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
        stroke: this.strokeColor, strokeWidth: this.strokeWidth, opacity: this.opacity
      })
    } else if (this.tool === 'arrow') {
      this.draft = this.buildArrow(pointer.x, pointer.y, pointer.x, pointer.y)
    }
    if (this.draft) c.add(this.draft)
  }

  private onMouseMoveEvt(e: fabric.IEvent<MouseEvent>) {
    const c = this.canvas
    const pointer = c.getPointer(e.e)
    this.opts.onMouseMove(pointer.x, pointer.y)

    if (this.isPanning) {
      const vpt = c.viewportTransform!
      vpt[4] += e.e.clientX - this.lastPan.x
      vpt[5] += e.e.clientY - this.lastPan.y
      this.lastPan = { x: e.e.clientX, y: e.e.clientY }
      c.requestRenderAll()
      return
    }

    if (!this.isDown || !this.draft) return
    const { x, y } = this.origin

    if (this.draft instanceof fabric.Rect) {
      this.draft.set({
        width: Math.abs(pointer.x - x), height: Math.abs(pointer.y - y),
        left: Math.min(pointer.x, x), top: Math.min(pointer.y, y)
      })
    } else if (this.draft instanceof fabric.Ellipse) {
      this.draft.set({
        rx: Math.abs(pointer.x - x) / 2, ry: Math.abs(pointer.y - y) / 2,
        left: Math.min(pointer.x, x), top: Math.min(pointer.y, y)
      })
    } else if (this.draft instanceof fabric.Line) {
      this.draft.set({ x2: pointer.x, y2: pointer.y })
    } else if (this.draft instanceof fabric.Group) {
      // arrow group — rebuild for simplicity
      c.remove(this.draft)
      this.draft = this.buildArrow(x, y, pointer.x, pointer.y)
      c.add(this.draft)
    }
    c.requestRenderAll()
  }

  private onMouseUp() {
    const c = this.canvas
    if (this.isPanning) {
      this.isPanning = false
      c.defaultCursor = this.tool === 'pan' ? 'grab' : 'default'
      return
    }
    if (this.isDown && this.draft) {
      const type = this.draft instanceof fabric.Rect ? 'RECT'
        : this.draft instanceof fabric.Ellipse ? 'CIRCLE'
        : this.draft instanceof fabric.Line ? 'LINE' : 'ARROW'
      this.tagObject(this.draft, type)
      this.pushHistory()
      this.commit(this.draft, 'add')
      this.draft = null
    }
    this.isDown = false
  }

  // ---------------- Object builders ----------------

  private buildArrow(x1: number, y1: number, x2: number, y2: number): fabric.Group {
    const line = new fabric.Line([x1, y1, x2, y2], {
      stroke: this.strokeColor, strokeWidth: this.strokeWidth
    })
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const headLen = 14 + this.strokeWidth
    const head = new fabric.Triangle({
      left: x2, top: y2, originX: 'center', originY: 'center',
      angle: (angle * 180) / Math.PI + 90,
      width: headLen, height: headLen, fill: this.strokeColor
    })
    const group = new fabric.Group([line, head], { opacity: this.opacity })
    return group
  }

  private buildSticky(x: number, y: number, color: string, text: string): fabric.Group {
    const rect = new fabric.Rect({
      width: 160, height: 120, fill: color, rx: 8, ry: 8,
      stroke: 'rgba(0,0,0,0.08)', strokeWidth: 1,
      shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.15)', blur: 8, offsetX: 2, offsetY: 3 })
    })
    const label = new fabric.Textbox(text, {
      width: 140, left: 10, top: 10, fontSize: 15, fill: '#333'
    })
    const group = new fabric.Group([rect, label], { left: x, top: y })
    return group
  }

  // ---------------- UID / type tagging ----------------

  private tagObject(obj: fabric.Object, wbType: string) {
    const anyObj = obj as any
    if (!anyObj.uid) anyObj.uid = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    anyObj.wbType = wbType
  }

  static uidOf(obj: fabric.Object): string {
    return (obj as any).uid
  }

  static typeOf(obj: fabric.Object): string {
    return (obj as any).wbType || 'PATH'
  }

  // ---------------- Persistence helpers ----------------

  /** Serialize a fabric object to a plain data object for storage/sync. */
  serialize(obj: fabric.Object): Record<string, any> {
    return obj.toObject(['uid', 'wbType', 'selectable', 'evented'])
  }

  private commit(obj: fabric.Object, reason: 'add' | 'modify') {
    if (this.suppressHistory) return
    this.opts.onObjectChanged(obj, reason)
  }

  /** Add or replace an object coming from a remote client / initial load. */
  applyRemoteObject(uid: string, wbType: string, data: Record<string, any>) {
    this.suppressHistory = true
    const existing = this.findByUid(uid)
    if (existing) this.canvas.remove(existing)
    fabric.util.enlivenObjects([data], (objects: fabric.Object[]) => {
      const obj = objects[0]
      if (obj) {
        ;(obj as any).uid = uid
        ;(obj as any).wbType = wbType
        obj.selectable = this.tool === 'select'
        this.canvas.add(obj)
        this.canvas.requestRenderAll()
      }
      this.suppressHistory = false
    }, 'fabric')
  }

  removeByUid(uid: string) {
    const obj = this.findByUid(uid)
    if (obj) {
      this.suppressHistory = true
      this.canvas.remove(obj)
      this.canvas.requestRenderAll()
      this.suppressHistory = false
    }
  }

  findByUid(uid: string): fabric.Object | undefined {
    return this.canvas.getObjects().find((o) => (o as any).uid === uid)
  }

  // ---------------- Layers ----------------

  bringForward() {
    const o = this.canvas.getActiveObject()
    if (o) { this.canvas.bringForward(o); this.canvas.requestRenderAll(); this.commit(o, 'modify') }
  }
  sendBackward() {
    const o = this.canvas.getActiveObject()
    if (o) { this.canvas.sendBackwards(o); this.canvas.requestRenderAll(); this.commit(o, 'modify') }
  }
  toggleLock() {
    const o = this.canvas.getActiveObject()
    if (!o) return
    const locked = !o.lockMovementX
    o.set({ lockMovementX: locked, lockMovementY: locked, lockScalingX: locked,
      lockScalingY: locked, lockRotation: locked, hasControls: !locked })
    o.selectable = !locked
    this.canvas.requestRenderAll()
    this.commit(o, 'modify')
  }
  toggleHide() {
    const o = this.canvas.getActiveObject()
    if (!o) return
    o.visible = !o.visible
    this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
    this.commit(o, 'modify')
  }
  deleteActive() {
    const o = this.canvas.getActiveObject()
    if (!o) return
    const uid = CanvasEngine.uidOf(o)
    this.canvas.remove(o)
    this.canvas.requestRenderAll()
    this.pushHistory()
    this.opts.onObjectRemoved(uid)
  }

  // ---------------- Zoom / pan ----------------

  zoomIn() { this.applyZoom(this.canvas.getZoom() * 1.15) }
  zoomOut() { this.applyZoom(this.canvas.getZoom() / 1.15) }
  resetView() {
    this.canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
  }
  private applyZoom(zoom: number) {
    const z = Math.min(Math.max(zoom, 0.1), 8)
    const center = this.canvas.getCenter()
    this.canvas.zoomToPoint({ x: center.left, y: center.top }, z)
  }
  getZoom() { return this.canvas.getZoom() }

  // ---------------- Undo / redo ----------------

  private pushHistory() {
    if (this.suppressHistory) return
    const json = JSON.stringify(this.canvas.toObject(['uid', 'wbType']))
    this.undoStack.push(json)
    if (this.undoStack.length > 50) this.undoStack.shift()
    this.redoStack = []
    this.notifyHistory()
  }

  undo() {
    if (this.undoStack.length <= 1) return
    const current = this.undoStack.pop()!
    this.redoStack.push(current)
    const prev = this.undoStack[this.undoStack.length - 1]
    this.loadState(prev)
    this.notifyHistory()
  }

  redo() {
    if (this.redoStack.length === 0) return
    const next = this.redoStack.pop()!
    this.undoStack.push(next)
    this.loadState(next)
    this.notifyHistory()
  }

  private loadState(json: string) {
    this.suppressHistory = true
    this.canvas.loadFromJSON(json, () => {
      this.canvas.requestRenderAll()
      this.suppressHistory = false
    })
  }

  private notifyHistory() {
    this.opts.onHistoryChange(this.undoStack.length > 1, this.redoStack.length > 0)
  }

  // ---------------- Background ----------------

  setBackground(color: string) {
    this.canvas.setBackgroundColor(color, () => this.canvas.requestRenderAll())
  }

  // ---------------- Export ----------------

  toPNG(): string {
    return this.canvas.toDataURL({ format: 'png', multiplier: 2 })
  }
  toSVG(): string {
    return this.canvas.toSVG()
  }

  // ---------------- Sizing ----------------

  resize(width: number, height: number) {
    this.canvas.setWidth(width)
    this.canvas.setHeight(height)
    this.canvas.requestRenderAll()
  }

  dispose() {
    this.canvas.dispose()
  }
}
