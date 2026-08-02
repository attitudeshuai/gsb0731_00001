import { ref } from 'vue'
import * as fabric from 'fabric'
import { useHistory, type HistoryEntry } from './useHistory'

export type Tool =
  | 'select' | 'pen' | 'rect' | 'circle' | 'arrow' | 'line'
  | 'text' | 'sticky' | 'mindmap' | 'pan'

export interface ToolSettings {
  stroke: string
  fill: string
  strokeWidth: number
  opacity: number
  fontSize: number
  stickyColor: string
}

const genId = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export interface CanvasObjectPayload {
  objectId: string
  objectType: string
  data: any
  zIndex: number
  locked: boolean
  visible: boolean
}

export interface LocalChange {
  op: 'upsert' | 'delete'
  obj: CanvasObjectPayload
}

export function useWhiteboardCanvas(
  canvasEl: HTMLCanvasElement,
  onLocalChange: (change: LocalChange) => void,
  onHistory?: (entry: HistoryEntry) => void,
  onCursorMove?: (x: number, y: number) => void
) {
  const canvas = new fabric.Canvas(canvasEl, {
    isDrawingMode: false,
    selection: true,
    backgroundColor: '#ffffff',
    preserveObjectStacking: true
  })

  const history = useHistory()
  const currentTool = ref<Tool>('select')
  const settings = ref<ToolSettings>({
    stroke: '#1f2937',
    fill: 'transparent',
    strokeWidth: 3,
    opacity: 1,
    fontSize: 20,
    stickyColor: '#fde68a'
  })

  const zoom = ref(1)
  let isPanning = false
  let lastPosX = 0
  let lastPosY = 0
  let isDrawingShape = false
  let shape: fabric.FabricObject | null = null
  let startX = 0
  let startY = 0
  let preModifyState: Record<string, any> = {}
  let suppressCommit = false

  function record(entry: HistoryEntry) {
    history.push(entry)
    onHistory?.(entry)
  }

  function ensureId(obj: any) {
    if (!obj.objectId) {
      obj.objectId = genId()
    }
    if (!obj.objectType) {
      obj.objectType = detectType(obj)
    }
  }

  function detectType(obj: any): string {
    if (obj.type === 'path') return 'pen'
    if (obj.type === 'rect') return 'rect'
    if (obj.type === 'circle') return 'circle'
    if (obj.type === 'i-text' || obj.type === 'textbox') return 'text'
    if (obj.type === 'line') return (obj.objectType === 'arrow') ? 'arrow' : 'line'
    if (obj.type === 'group') return obj.objectType || 'group'
    if (obj.type === 'triangle') return 'triangle'
    return obj.type || 'object'
  }

  function isMindmapObject(obj: any): boolean {
    return !!(obj && (obj.mindmapNodeId || obj.mindmapEdge || obj.isMindmapObject))
  }

  function toPayload(obj: any): CanvasObjectPayload {
    ensureId(obj)
    return {
      objectId: obj.objectId,
      objectType: obj.objectType || detectType(obj),
      data: obj.toObject(['objectId', 'objectType', 'crossOrigin', 'stickyColor']),
      zIndex: canvas.getObjects().indexOf(obj),
      locked: !!obj.locked,
      visible: obj.visible !== false
    }
  }

  function applyTool() {
    canvas.isDrawingMode = currentTool.value === 'pen'
    canvas.selection = currentTool.value === 'select'
    canvas.defaultCursor = currentTool.value === 'pan' ? 'grab' : 'default'
    canvas.forEachObject((o: any) => {
      if (isMindmapObject(o)) {
        const isTextLayer = o.type === 'i-text' || o.type === 'textbox'
        o.selectable = !isTextLayer
        o.evented = !isTextLayer
        o.hasControls = false
        o.hasBorders = true
        o.lockMovementX = true
        o.lockMovementY = true
        o.lockScalingX = true
        o.lockScalingY = true
        o.lockRotation = true
        return
      }
      o.selectable = currentTool.value === 'select' && !o.locked
      o.evented = true
    })
    if (currentTool.value === 'pen') {
      const brush = canvas.freeDrawingBrush as fabric.PencilBrush
      if (brush) {
        brush.color = settings.value.stroke
        brush.width = settings.value.strokeWidth
      }
    }
    canvas.requestRenderAll()
  }

  function setTool(tool: Tool) {
    currentTool.value = tool
    if (tool === 'text') canvas.defaultCursor = 'text'
    applyTool()
  }

  function setSettings(patch: Partial<ToolSettings>) {
    Object.assign(settings.value, patch)
    applyTool()
    const active = canvas.getActiveObject() as any
    if (active && !history.applying.value && !isMindmapObject(active)) {
      if (patch.stroke !== undefined) active.set('stroke', patch.stroke)
      if (patch.fill !== undefined) active.set('fill', patch.fill)
      if (patch.strokeWidth !== undefined) active.set('strokeWidth', patch.strokeWidth)
      if (patch.opacity !== undefined) active.set('opacity', patch.opacity)
      canvas.requestRenderAll()
      commitObject(active)
    }
  }

  function screenToCanvas(e: fabric.TPointerEvent) {
    const pointer = canvas.getScenePoint(e)
    return { x: pointer.x, y: pointer.y }
  }

  function commitObject(obj: any) {
    if (suppressCommit) return
    ensureId(obj)
    const payload = toPayload(obj)
    onLocalChange({ op: 'upsert', obj: payload })
  }

  function notifyDelete(obj: any) {
    if (suppressCommit) return
    ensureId(obj)
    onLocalChange({ op: 'delete', obj: toPayload(obj) })
  }

  function addLocalObject(obj: any, label: string) {
    ensureId(obj)
    obj._restored = false
    canvas.add(obj)
    const payload = toPayload(obj)
    commitObject(obj)
    record({
      scope: 'canvas',
      label,
      broadcast: { scope: 'canvas', action: 'delete', data: { objectId: payload.objectId } },
      redoBroadcast: { scope: 'canvas', action: 'upsert', object: payload },
      apply: () => {
        const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId)
        if (existing) return
        fabric.util.enlivenObjects([payload.data]).then((objs: any[]) => {
          objs.forEach((o: any) => {
            o.objectId = payload.objectId
            o.objectType = payload.objectType
            o._restored = true
            canvas.add(o)
          })
          canvas.requestRenderAll()
        })
        onLocalChange({ op: 'upsert', obj: payload })
      },
      revert: () => {
        const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId)
        if (existing) canvas.remove(existing)
        canvas.requestRenderAll()
        onLocalChange({ op: 'delete', obj: payload })
      }
    })
    return obj
  }

  canvas.on('path:created', (e: any) => {
    const path = e.path
    path.set({
      stroke: settings.value.stroke,
      strokeWidth: settings.value.strokeWidth,
      opacity: settings.value.opacity,
      objectType: 'pen'
    })
    ensureId(path)
    path._restored = false
    const payload = toPayload(path)
    commitObject(path)
    record({
      scope: 'canvas',
      label: 'Draw path',
      broadcast: { scope: 'canvas', action: 'delete', data: { objectId: payload.objectId } },
      redoBroadcast: { scope: 'canvas', action: 'upsert', object: payload },
      apply: () => {
        fabric.util.enlivenObjects([payload.data]).then((objs: any[]) => {
          objs.forEach((o: any) => {
            o.objectId = payload.objectId
            o.objectType = 'pen'
            o._restored = true
            canvas.add(o)
          })
          canvas.requestRenderAll()
        })
        onLocalChange({ op: 'upsert', obj: payload })
      },
      revert: () => {
        const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId)
        if (existing) canvas.remove(existing)
        canvas.requestRenderAll()
        onLocalChange({ op: 'delete', obj: payload })
      }
    })
  })

  canvas.on('object:modified', (e: any) => {
    if (e.target && !history.applying.value && !isMindmapObject(e.target)) {
      const obj = e.target
      ensureId(obj)
      const after = toPayload(obj)
      const before = preModifyState[obj.objectId]
      const beforePayload: CanvasObjectPayload | null = before
        ? { ...after, data: before.data, zIndex: before.zIndex, locked: before.locked, visible: before.visible }
        : null
      commitObject(obj)
      if (beforePayload) {
        record({
          scope: 'canvas',
          label: 'Modify object',
          broadcast: { scope: 'canvas', action: 'upsert', object: beforePayload },
          redoBroadcast: { scope: 'canvas', action: 'upsert', object: after },
          apply: () => restoreObjectState(after),
          revert: () => restoreObjectState(beforePayload)
        })
      }
      delete preModifyState[obj.objectId]
    }
  })

  function restoreObjectState(payload: CanvasObjectPayload) {
    const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId) as any
    if (!existing) return
    if (!payload.visible) {
      existing.set({ visible: false })
    } else {
      existing.set({
        left: payload.data.left,
        top: payload.data.top,
        scaleX: payload.data.scaleX ?? 1,
        scaleY: payload.data.scaleY ?? 1,
        angle: payload.data.angle ?? 0,
        stroke: payload.data.stroke,
        fill: payload.data.fill,
        strokeWidth: payload.data.strokeWidth,
        opacity: payload.data.opacity,
        visible: payload.visible,
        locked: payload.locked
      })
      existing.setCoords()
    }
    canvas.requestRenderAll()
    onLocalChange({ op: 'upsert', obj: payload })
  }

  canvas.on('mouse:down', (opt: any) => {
    const evt = opt.e as MouseEvent
    if (currentTool.value === 'pan' || evt.button === 1 || (evt as any).spaceKey) {
      isPanning = true
      canvas.defaultCursor = 'grabbing'
      lastPosX = evt.clientX
      lastPosY = evt.clientY
      canvas.selection = false
      return
    }

    if (currentTool.value === 'select') {
      const target = opt.target as any
      if (target && target.objectId && !isMindmapObject(target)) {
        preModifyState[target.objectId] = toPayload(target)
      }
      return
    }

    if (currentTool.value === 'text') {
      const point = screenToCanvas(opt.e)
      const text = new fabric.IText('Text', {
        left: point.x,
        top: point.y,
        fill: settings.value.stroke,
        fontSize: settings.value.fontSize,
        opacity: settings.value.opacity,
        objectType: 'text'
      })
      addLocalObject(text, 'Add text')
      canvas.setActiveObject(text)
      text.enterEditing()
      currentTool.value = 'select'
      applyTool()
      return
    }

    if (currentTool.value === 'sticky') {
      const point = screenToCanvas(opt.e)
      const note = createStickyNote(point.x, point.y, '', settings.value.stickyColor)
      addLocalObject(note, 'Add sticky note')
      return
    }

    if (['rect', 'circle', 'arrow', 'line'].includes(currentTool.value)) {
      const point = screenToCanvas(opt.e)
      startX = point.x
      startY = point.y
      isDrawingShape = true

      if (currentTool.value === 'rect') {
        shape = new fabric.Rect({
          left: startX, top: startY, width: 1, height: 1,
          fill: settings.value.fill, stroke: settings.value.stroke,
          strokeWidth: settings.value.strokeWidth, opacity: settings.value.opacity,
          objectType: 'rect'
        } as any)
      } else if (currentTool.value === 'circle') {
        shape = new fabric.Circle({
          left: startX, top: startY, radius: 1,
          fill: settings.value.fill, stroke: settings.value.stroke,
          strokeWidth: settings.value.strokeWidth, opacity: settings.value.opacity,
          objectType: 'circle'
        } as any)
      } else if (currentTool.value === 'line') {
        shape = new fabric.Line([startX, startY, startX, startY], {
          stroke: settings.value.stroke,
          strokeWidth: settings.value.strokeWidth,
          opacity: settings.value.opacity,
          objectType: 'line'
        } as any)
      } else if (currentTool.value === 'arrow') {
        shape = createArrow(startX, startY, startX, startY)
      }
      if (shape) {
        ensureId(shape)
        shape._restored = false
        canvas.add(shape)
      }
    }
  })

  canvas.on('mouse:move', (opt: any) => {
    const evt = opt.e as MouseEvent
    if (onCursorMove) {
      const p = screenToCanvas(opt.e)
      onCursorMove(p.x, p.y)
    }
    if (isPanning) {
      const vpt = canvas.viewportTransform!
      vpt[4] += evt.clientX - lastPosX
      vpt[5] += evt.clientY - lastPosY
      lastPosX = evt.clientX
      lastPosY = evt.clientY
      canvas.requestRenderAll()
      return
    }
    if (isDrawingShape && shape) {
      const point = screenToCanvas(opt.e)
      updateShape(shape, startX, startY, point.x, point.y)
      canvas.requestRenderAll()
    }
  })

  canvas.on('mouse:up', () => {
    if (isPanning) {
      isPanning = false
      canvas.selection = currentTool.value === 'select'
      applyTool()
    }
    if (isDrawingShape && shape) {
      isDrawingShape = false
      const drawn = shape
      shape = null
      const payload = toPayload(drawn)
      commitObject(drawn)
      record({
        scope: 'canvas',
        label: `Add ${payload.objectType}`,
        broadcast: { scope: 'canvas', action: 'delete', data: { objectId: payload.objectId } },
        redoBroadcast: { scope: 'canvas', action: 'upsert', object: payload },
        apply: () => {
          fabric.util.enlivenObjects([payload.data]).then((objs: any[]) => {
            objs.forEach((o: any) => {
              o.objectId = payload.objectId
              o.objectType = payload.objectType
              o._restored = true
              canvas.add(o)
            })
            canvas.requestRenderAll()
          })
          onLocalChange({ op: 'upsert', obj: payload })
        },
        revert: () => {
          const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId)
          if (existing) canvas.remove(existing)
          canvas.requestRenderAll()
          onLocalChange({ op: 'delete', obj: payload })
        }
      })
      currentTool.value = 'select'
      applyTool()
    }
  })

  canvas.on('mouse:wheel', (opt: any) => {
    const evt = opt.e as WheelEvent
    if (!evt.ctrlKey && !evt.metaKey) return
    evt.preventDefault()
    evt.stopPropagation()
    const delta = -evt.deltaY / 1000
    zoom.value = clamp(zoom.value + delta, 0.2, 4)
    const point = new fabric.Point(evt.offsetX, evt.offsetY)
    canvas.zoomToPoint(point, zoom.value)
    canvas.requestRenderAll()
  })

  function updateShape(obj: fabric.FabricObject, x1: number, y1: number, x2: number, y2: number) {
    if (obj.type === 'rect') {
      const r = obj as fabric.Rect
      r.set({ left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) })
      r.setCoords()
    } else if (obj.type === 'circle') {
      const c = obj as fabric.Circle
      const radius = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 2
      c.set({ left: x1 - radius, top: y1 - radius, radius })
      c.setCoords()
    } else if (obj.type === 'line') {
      const l = obj as fabric.Line
      l.set({ x1, y1, x2, y2 })
      l.setCoords()
    } else if (obj.type === 'group' && obj.objectType === 'arrow') {
      const group = obj as fabric.Group
      const line = group._objects[0] as fabric.Line
      line.set({ x1, y1, x2, y2 })
      const head = group._objects[1] as fabric.Triangle
      const angle = Math.atan2(y2 - y1, x2 - x1)
      const size = 12 + settings.value.strokeWidth * 2
      head.set({
        left: x2, top: y2, width: size, height: size,
        angle: (angle * 180) / Math.PI + 90, fill: settings.value.stroke
      })
      group.setCoords()
      group.set('dirty', true)
    }
  }

  function createArrow(x1: number, y1: number, x2: number, y2: number): fabric.Group {
    const line = new fabric.Line([x1, y1, x2, y2], {
      stroke: settings.value.stroke,
      strokeWidth: settings.value.strokeWidth,
      opacity: settings.value.opacity
    })
    const head = makeArrowHead(x1, y1, x2, y2)
    const group = new fabric.Group([line, head], {
      stroke: settings.value.stroke,
      strokeWidth: settings.value.strokeWidth,
      opacity: settings.value.opacity
    } as any)
    group.objectType = 'arrow'
    return group
  }

  function makeArrowHead(x1: number, y1: number, x2: number, y2: number): fabric.Triangle {
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const size = 12 + settings.value.strokeWidth * 2
    return new fabric.Triangle({
      left: x2,
      top: y2,
      width: size,
      height: size,
      fill: settings.value.stroke,
      angle: (angle * 180) / Math.PI + 90,
      originX: 'center',
      originY: 'center'
    })
  }

  function createStickyNote(x: number, y: number, text: string, color: string): fabric.Group {
    const rect = new fabric.Rect({
      width: 180, height: 160,
      fill: color, rx: 6, ry: 6,
      stroke: 'rgba(0,0,0,0.1)', strokeWidth: 1
    })
    const t = new fabric.IText(text || 'Note', {
      left: 10, top: 10, width: 160,
      fontSize: 15, fill: '#1f2937',
      editable: true
    })
    const group = new fabric.Group([rect, t], { left: x, top: y } as any)
    group.objectType = 'sticky'
    group.stickyColor = color
    return group
  }

  function deleteSelected() {
    const active = (canvas.getActiveObjects() as any[]).filter(o => !isMindmapObject(o))
    if (active.length === 0) return
    const snapshots = active.map(o => toPayload(o))
    active.forEach(o => {
      canvas.remove(o)
      notifyDelete(o)
    })
    canvas.discardActiveObject()
    canvas.requestRenderAll()
    record({
      scope: 'canvas',
      label: `Delete ${snapshots.length} object(s)`,
      broadcast: { scope: 'canvas', action: 'upsert-many', data: { objects: snapshots } },
      redoBroadcast: {
        scope: 'canvas', action: 'delete-many',
        data: { objectIds: snapshots.map(s => s.objectId) }
      },
      apply: () => {
        snapshots.forEach(p => {
          const existing = canvas.getObjects().find((o: any) => o.objectId === p.objectId)
          if (existing) canvas.remove(existing)
          onLocalChange({ op: 'delete', obj: p })
        })
        canvas.requestRenderAll()
      },
      revert: () => {
        snapshots.forEach(p => {
          fabric.util.enlivenObjects([p.data]).then((objs: any[]) => {
            objs.forEach((o: any) => {
              o.objectId = p.objectId
              o.objectType = p.objectType
              o._restored = true
              canvas.add(o)
            })
            canvas.requestRenderAll()
          })
          onLocalChange({ op: 'upsert', obj: p })
        })
      }
    })
  }

  function applyZIndex(objectId: string, zIndex: number) {
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (!obj) return
    const clamped = Math.max(0, Math.min(zIndex, canvas.getObjects().length - 1))
    canvas.moveObjectTo(obj, clamped)
    canvas.requestRenderAll()
    const payload = toPayload(obj)
    onLocalChange({ op: 'upsert', obj: payload })
  }

  function bringForward() {
    const active = canvas.getActiveObject() as any
    if (!active || isMindmapObject(active)) return
    const before = toPayload(active)
    canvas.bringObjectForward(active)
    const after = toPayload(active)
    commitObject(active)
    record({
      scope: 'canvas',
      label: 'Bring forward',
      broadcast: { scope: 'canvas', action: 'set-zindex', data: { objectId: before.objectId, zIndex: before.zIndex } },
      redoBroadcast: { scope: 'canvas', action: 'set-zindex', data: { objectId: after.objectId, zIndex: after.zIndex } },
      apply: () => applyZIndex(after.objectId, after.zIndex),
      revert: () => applyZIndex(before.objectId, before.zIndex)
    })
  }

  function sendBackward() {
    const active = canvas.getActiveObject() as any
    if (!active || isMindmapObject(active)) return
    const before = toPayload(active)
    canvas.sendObjectBackwards(active)
    const after = toPayload(active)
    commitObject(active)
    record({
      scope: 'canvas',
      label: 'Send backward',
      broadcast: { scope: 'canvas', action: 'set-zindex', data: { objectId: before.objectId, zIndex: before.zIndex } },
      redoBroadcast: { scope: 'canvas', action: 'set-zindex', data: { objectId: after.objectId, zIndex: after.zIndex } },
      apply: () => applyZIndex(after.objectId, after.zIndex),
      revert: () => applyZIndex(before.objectId, before.zIndex)
    })
  }

  function toggleLock() {
    const active = canvas.getActiveObject() as any
    if (!active || isMindmapObject(active)) return
    active.locked = !active.locked
    active.selectable = !active.locked && currentTool.value === 'select'
    active.evented = !active.locked
    canvas.requestRenderAll()
    const after = toPayload(active)
    commitObject(active)
    record({
      scope: 'canvas',
      label: active.locked ? 'Lock object' : 'Unlock object',
      broadcast: { scope: 'canvas', action: 'set-lock', data: { objectId: after.objectId, locked: !after.locked } },
      redoBroadcast: { scope: 'canvas', action: 'set-lock', data: { objectId: after.objectId, locked: after.locked } },
      apply: () => setLockState(after.objectId, after.locked),
      revert: () => setLockState(after.objectId, !after.locked)
    })
  }

  function setLockState(objectId: string, locked: boolean) {
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (!obj) return
    obj.locked = locked
    obj.selectable = !locked && currentTool.value === 'select'
    obj.evented = !locked
    canvas.requestRenderAll()
    onLocalChange({ op: 'upsert', obj: toPayload(obj) })
  }

  function toggleVisibility() {
    const active = canvas.getActiveObject() as any
    if (!active || isMindmapObject(active)) return
    active.visible = !active.visible
    canvas.requestRenderAll()
    const after = toPayload(active)
    commitObject(active)
    record({
      scope: 'canvas',
      label: active.visible ? 'Show object' : 'Hide object',
      broadcast: { scope: 'canvas', action: 'set-visibility', data: { objectId: after.objectId, visible: !after.visible } },
      redoBroadcast: { scope: 'canvas', action: 'set-visibility', data: { objectId: after.objectId, visible: after.visible } },
      apply: () => setVisibilityState(after.objectId, after.visible),
      revert: () => setVisibilityState(after.objectId, !after.visible)
    })
  }

  function setVisibilityState(objectId: string, visible: boolean) {
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (!obj) return
    obj.visible = visible
    canvas.requestRenderAll()
    onLocalChange({ op: 'upsert', obj: toPayload(obj) })
  }

  function setZoom(z: number) {
    zoom.value = clamp(z, 0.2, 4)
    canvas.setZoom(zoom.value)
    canvas.requestRenderAll()
  }

  function resetView() {
    zoom.value = 1
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0])
    canvas.requestRenderAll()
  }

  function loadSnapshot(objects: any[]) {
    suppressCommit = true
    canvas.clear()
    canvas.backgroundColor = '#ffffff'
    const tasks = objects.map(o => {
      return fabric.util.enlivenObjects([o.data]).then((enlivened: any[]) => {
        enlivened.forEach((enlivenedObj: any) => {
          enlivenedObj.objectId = o.objectId
          enlivenedObj.objectType = o.objectType
          enlivenedObj.locked = o.locked
          enlivenedObj.visible = o.visible
          enlivenedObj._restored = true
          canvas.add(enlivenedObj)
        })
      })
    })
    Promise.all(tasks).then(() => {
      suppressCommit = false
      applyTool()
      canvas.requestRenderAll()
    })
  }

  function applyRemoteUpsert(payload: CanvasObjectPayload) {
    suppressCommit = true
    const existing = canvas.getObjects().find((o: any) => o.objectId === payload.objectId) as any
    if (existing) {
      canvas.remove(existing)
    }
    fabric.util.enlivenObjects([payload.data]).then((objs: any[]) => {
      objs.forEach((obj: any) => {
        obj.objectId = payload.objectId
        obj.objectType = payload.objectType
        obj.locked = payload.locked
        obj.visible = payload.visible
        obj._restored = true
        canvas.add(obj)
      })
      suppressCommit = false
      canvas.requestRenderAll()
    })
  }

  function applyRemoteDelete(objectId: string) {
    suppressCommit = true
    const existing = canvas.getObjects().find((o: any) => o.objectId === objectId)
    if (existing) canvas.remove(existing)
    suppressCommit = false
    canvas.requestRenderAll()
  }

  function applyRemoteSetLock(objectId: string, locked: boolean) {
    suppressCommit = true
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (obj) {
      obj.locked = locked
      obj.selectable = !locked && currentTool.value === 'select'
      obj.evented = !locked
      canvas.requestRenderAll()
    }
    suppressCommit = false
  }

  function applyRemoteSetVisibility(objectId: string, visible: boolean) {
    suppressCommit = true
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (obj) {
      obj.visible = visible
      canvas.requestRenderAll()
    }
    suppressCommit = false
  }

  function applyRemoteSetZIndex(objectId: string, zIndex: number) {
    suppressCommit = true
    const obj = canvas.getObjects().find((o: any) => o.objectId === objectId) as any
    if (obj) {
      const clamped = Math.max(0, Math.min(zIndex, canvas.getObjects().length - 1))
      canvas.moveObjectTo(obj, clamped)
      canvas.requestRenderAll()
    }
    suppressCommit = false
  }

  function applyRemoteUpsertMany(items: CanvasObjectPayload[]) {
    items.forEach(p => applyRemoteUpsert(p))
  }

  function applyRemoteDeleteMany(objectIds: string[]) {
    suppressCommit = true
    objectIds.forEach(id => {
      const existing = canvas.getObjects().find((o: any) => o.objectId === id)
      if (existing) canvas.remove(existing)
    })
    suppressCommit = false
    canvas.requestRenderAll()
  }

  function exportPNG(): string {
    return canvas.toDataURL({ format: 'png', multiplier: 2 })
  }

  function exportSVG(): string {
    return canvas.toSVG()
  }

  function getObjectsList(): CanvasObjectPayload[] {
    return canvas.getObjects()
      .filter((o: any) => !isMindmapObject(o))
      .map((o: any) => toPayload(o))
  }

  function getActiveObjectInfo() {
    const o = canvas.getActiveObject() as any
    if (!o || isMindmapObject(o)) return null
    return {
      objectId: o.objectId,
      type: o.objectType || detectType(o),
      locked: !!o.locked,
      visible: o.visible !== false
    }
  }

  async function undo() {
    return history.undo()
  }

  async function redo() {
    return history.redo()
  }

  function canUndo() { return history.canUndo() }
  function canRedo() { return history.canRedo() }
  function clearHistory() { history.clear() }

  function dispose() {
    canvas.dispose()
  }

  function resize(width: number, height: number) {
    canvas.setDimensions({ width, height })
    canvas.requestRenderAll()
  }

  return {
    canvas,
    currentTool,
    settings,
    zoom,
    setTool,
    setSettings,
    deleteSelected,
    bringForward,
    sendBackward,
    toggleLock,
    toggleVisibility,
    setZoom,
    resetView,
    loadSnapshot,
    applyRemoteUpsert,
    applyRemoteDelete,
    applyRemoteSetLock,
    applyRemoteSetVisibility,
    applyRemoteSetZIndex,
    applyRemoteUpsertMany,
    applyRemoteDeleteMany,
    exportPNG,
    exportSVG,
    getObjectsList,
    getActiveObjectInfo,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    dispose,
    resize
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}
