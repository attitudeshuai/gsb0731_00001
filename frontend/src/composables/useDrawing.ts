import { fabric } from 'fabric'
import { useCanvasStore } from '@/stores/canvas'
import type { ToolType, DrawingSettings } from '@/types'

let currentShape: fabric.Object | null = null
let isDrawing = false
let startX = 0
let startY = 0

// 绘制工具逻辑 composable
export function useDrawing(
  getCanvas: () => fabric.Canvas | null,
  onObjectAdded?: (obj: fabric.Object) => void,
  onObjectModified?: () => void
) {
  const canvasStore = useCanvasStore()

  // 根据当前工具设置 Fabric Canvas 交互模式
  function applyTool(tool: ToolType): void {
    const canvas = getCanvas()
    if (!canvas) return

    canvas.isDrawingMode = false
    canvas.selection = true
    canvas.defaultCursor = 'default'
    canvas.hoverCursor = 'move'

    if (tool === 'pen') {
      canvas.isDrawingMode = true
      canvas.freeDrawingBrush = new fabric.PencilBrush(canvas)
      canvas.freeDrawingBrush.color = canvasStore.drawingSettings.color
      canvas.freeDrawingBrush.width = canvasStore.drawingSettings.strokeWidth
    } else if (tool === 'select') {
      canvas.defaultCursor = 'default'
      canvas.hoverCursor = 'move'
    } else {
      canvas.selection = false
      canvas.defaultCursor = 'crosshair'
      canvas.hoverCursor = 'crosshair'
    }

    canvas.requestRenderAll()
  }

  // 应用绘制设置到画笔
  function applyDrawingSettings(settings: DrawingSettings): void {
    const canvas = getCanvas()
    if (!canvas) return
    if (canvas.isDrawingMode && canvas.freeDrawingBrush) {
      canvas.freeDrawingBrush.color = settings.color
      canvas.freeDrawingBrush.width = settings.strokeWidth
    }
  }

  // 处理鼠标按下：开始绘制图形
  function handleMouseDown(opt: fabric.IEvent): void {
    const canvas = getCanvas()
    if (!canvas) return
    const tool = canvasStore.currentTool
    if (tool === 'select' || tool === 'pen') return

    const e = opt.e as MouseEvent
    if (e.button !== 0) return

    const pointer = canvas.getPointer(e)
    startX = pointer.x
    startY = pointer.y
    isDrawing = true

    const settings = canvasStore.drawingSettings
    const commonOptions: Partial<fabric.IObjectOptions> = {
      stroke: settings.color,
      strokeWidth: settings.strokeWidth,
      opacity: settings.opacity,
      fill: settings.fillColor === 'transparent' ? 'transparent' : settings.fillColor,
      selectable: false,
      evented: false
    }

    switch (tool) {
      case 'rect':
        currentShape = new fabric.Rect({
          left: startX,
          top: startY,
          width: 0,
          height: 0,
          ...commonOptions
        })
        break
      case 'circle':
        currentShape = new fabric.Circle({
          left: startX,
          top: startY,
          radius: 0,
          ...commonOptions
        })
        break
      case 'line':
        currentShape = new fabric.Line([startX, startY, startX, startY], {
          ...commonOptions
        })
        break
      case 'arrow':
        currentShape = createArrow(startX, startY, startX, startY, settings)
        break
      case 'text':
        isDrawing = false
        createText(pointer.x, pointer.y)
        return
      case 'sticky':
        isDrawing = false
        createSticky(pointer.x, pointer.y)
        return
      default:
        return
    }

    if (currentShape) {
      canvas.add(currentShape)
    }
  }

  // 处理鼠标移动：更新图形
  function handleMouseMove(opt: fabric.IEvent): void {
    if (!isDrawing || !currentShape) return
    const canvas = getCanvas()
    if (!canvas) return

    const tool = canvasStore.currentTool
    const pointer = canvas.getPointer(opt.e as MouseEvent)

    if (tool === 'rect') {
      const rect = currentShape as fabric.Rect
      rect.set({
        left: Math.min(startX, pointer.x),
        top: Math.min(startY, pointer.y),
        width: Math.abs(pointer.x - startX),
        height: Math.abs(pointer.y - startY)
      })
    } else if (tool === 'circle') {
      const circle = currentShape as fabric.Circle
      const radius = Math.max(Math.abs(pointer.x - startX), Math.abs(pointer.y - startY)) / 2
      circle.set({
        left: Math.min(startX, pointer.x),
        top: Math.min(startY, pointer.y),
        radius
      })
    } else if (tool === 'line') {
      const line = currentShape as fabric.Line
      line.set({ x2: pointer.x, y2: pointer.y })
    } else if (tool === 'arrow') {
      canvas.remove(currentShape)
      currentShape = createArrow(startX, startY, pointer.x, pointer.y, canvasStore.drawingSettings)
      canvas.add(currentShape)
    }

    canvas.requestRenderAll()
  }

  // 处理鼠标抬起：完成绘制
  function handleMouseUp(): void {
    if (!isDrawing || !currentShape) {
      isDrawing = false
      return
    }
    const canvas = getCanvas()
    if (canvas) {
      currentShape.set({ selectable: true, evented: true })
      canvas.setActiveObject(currentShape)
      onObjectAdded?.(currentShape)
      onObjectModified?.()
    }
    currentShape = null
    isDrawing = false
  }

  // 创建箭头（使用带箭头的 Path）
  function createArrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    settings: DrawingSettings
  ): fabric.Path {
    const headLength = Math.max(settings.strokeWidth * 4, 12)
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const p1x = x2 - headLength * Math.cos(angle - Math.PI / 6)
    const p1y = y2 - headLength * Math.sin(angle - Math.PI / 6)
    const p2x = x2 - headLength * Math.cos(angle + Math.PI / 6)
    const p2y = y2 - headLength * Math.sin(angle + Math.PI / 6)

    const pathStr = `M ${x1} ${y1} L ${x2} ${y2} M ${p1x} ${p1y} L ${x2} ${y2} L ${p2x} ${p2y}`
    return new fabric.Path(pathStr, {
      stroke: settings.color,
      strokeWidth: settings.strokeWidth,
      opacity: settings.opacity,
      fill: 'transparent',
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      selectable: false,
      evented: false
    })
  }

  // 创建文本
  function createText(x: number, y: number): void {
    const canvas = getCanvas()
    if (!canvas) return
    const settings = canvasStore.drawingSettings
    const text = new fabric.Textbox('双击编辑文本', {
      left: x,
      top: y,
      width: 200,
      fontSize: 20,
      fill: settings.color,
      opacity: settings.opacity,
      fontFamily: 'sans-serif',
      editable: true
    })
    canvas.add(text)
    canvas.setActiveObject(text)
    text.enterEditing()
    text.selectAll()
    onObjectAdded?.(text)
    onObjectModified?.()
  }

  // 创建便签
  function createSticky(x: number, y: number): void {
    const canvas = getCanvas()
    if (!canvas) return
    const settings = canvasStore.drawingSettings
    const stickyColor = settings.fillColor !== 'transparent' ? settings.fillColor : '#fef08a'

    const group = createStickyNoteGroup(x, y, stickyColor, settings.color)
    canvas.add(group)
    canvas.setActiveObject(group)
    onObjectAdded?.(group)
    onObjectModified?.()
  }

  // 便签内容更新回调
  let stickyUpdateCallback: ((() => void) | null) = null

  // 创建便签组（背景矩形 + 文本）
  function createStickyNoteGroup(
    x: number,
    y: number,
    bgColor: string,
    textColor: string
  ): fabric.Group {
    const rect = new fabric.Rect({
      width: 180,
      height: 140,
      fill: bgColor,
      rx: 4,
      ry: 4,
      stroke: 'rgba(0,0,0,0.1)',
      strokeWidth: 1
    })

    const text = new fabric.Textbox('便签内容', {
      left: 10,
      top: 10,
      width: 160,
      fontSize: 14,
      fill: textColor,
      fontFamily: 'sans-serif',
      editable: true,
      backgroundColor: 'transparent'
    })

    const group = new fabric.Group([rect, text], {
      left: x,
      top: y,
      lockScalingFlip: true,
      data: { isSticky: true, bgColor, textColor }
    })

    return group
  }

  // 处理对象双击：编辑便签或文本
  function handleObjectDblClick(opt: fabric.IEvent): void {
    const canvas = getCanvas()
    if (!canvas || !opt.target) return
    const target = opt.target

    if (target.type === 'group' && target.data?.isSticky) {
      enterStickyEditing(target as fabric.Group)
    } else if (target.type === 'textbox') {
      const textbox = target as fabric.Textbox
      textbox.enterEditing()
      textbox.selectAll()
    }
  }

  // 进入便签编辑模式
  function enterStickyEditing(group: fabric.Group): void {
    const canvas = getCanvas()
    if (!canvas) return

    const objects = group.getObjects().slice()
    const textObj = objects.find((o) => o.type === 'textbox') as fabric.Textbox | undefined
    const rectObj = objects.find((o) => o.type === 'rect') as fabric.Rect | undefined
    if (!textObj) return

    // 记录组在画布上的绝对位置（左上角）
    const origLeft = group.left ?? 0
    const origTop = group.top ?? 0

    // 在解散前，利用组的变换矩阵计算每个子对象在画布上的绝对左上角坐标。
    // Group 子对象的 originX/originY 保持 left/top，left/top 是相对组中心的左上角位置，
    // 因此 transformPoint((left,top), groupMatrix) 直接就是画布上的绝对左上角，不能再减半宽高。
    const groupMatrix = group.calcTransformMatrix()
    const textAbsPos = fabric.util.transformPoint(
      new fabric.Point(textObj.left ?? 0, textObj.top ?? 0),
      groupMatrix
    )
    const rectAbsPos = rectObj
      ? fabric.util.transformPoint(
          new fabric.Point(rectObj.left ?? 0, rectObj.top ?? 0),
          groupMatrix
        )
      : null

    // 解除组与子对象的关联，移除组
    objects.forEach((obj) => { obj.group = undefined })
    group._objects = []
    canvas.remove(group)

    // 将子对象放到画布的绝对左上角坐标位置
    if (rectObj && rectAbsPos) {
      rectObj.set({
        left: rectAbsPos.x,
        top: rectAbsPos.y,
        selectable: false,
        evented: false,
        opacity: 0.5
      })
      rectObj.setCoords()
      canvas.add(rectObj)
    }

    textObj.set({
      left: textAbsPos.x,
      top: textAbsPos.y,
      selectable: true,
      evented: true,
      editable: true
    })
    textObj.setCoords()
    canvas.add(textObj)
    canvas.setActiveObject(textObj)
    textObj.enterEditing()
    textObj.selectAll()
    canvas.requestRenderAll()

    stickyUpdateCallback = () => {
      finishStickyEditing(textObj, rectObj, origLeft, origTop)
    }
    textObj.on('editing:exited', stickyUpdateCallback)
  }

  // 完成便签编辑，重新组合
  function finishStickyEditing(
    textObj: fabric.Textbox,
    rectObj: fabric.Rect | undefined,
    origLeft: number,
    origTop: number
  ): void {
    const canvas = getCanvas()
    if (!canvas) return

    if (stickyUpdateCallback) {
      textObj.off('editing:exited', stickyUpdateCallback)
      stickyUpdateCallback = null
    }

    const bgColor = (rectObj?.fill as string) || '#fef08a'
    const textColor = (textObj.fill as string) || '#1f2937'

    // 计算新的尺寸
    const textWidth = Math.max((textObj.width ?? 100) + 20, 180)
    const textHeight = Math.max((textObj.height ?? 100) + 20, 140)

    // 关键：必须先从画布移除子对象，再创建 Group。
    // 如果对象仍在 canvas 上，Fabric 会按它们的画布绝对坐标计算 Group 边界，
    // 导致我们设置的相对坐标 (0,0)/(10,10) 被覆盖，组位置错乱。
    canvas.remove(textObj)
    if (rectObj) canvas.remove(rectObj)

    // 子对象在组内使用相对坐标：rect 在 (0,0)，text 在 (10,10)
    if (rectObj) {
      rectObj.set({
        left: 0,
        top: 0,
        width: textWidth,
        height: textHeight,
        selectable: true,
        evented: true,
        opacity: 1
      })
    }

    textObj.set({
      left: 10,
      top: 10,
      selectable: false,
      evented: false
    })

    const items: fabric.Object[] = []
    if (rectObj) items.push(rectObj)
    items.push(textObj)

    // 从不在画布上的对象创建 Group，Fabric 会正确计算相对位置
    const newGroup = new fabric.Group(items, {
      data: { isSticky: true, bgColor, textColor }
    })

    // 创建完成后再设置组在画布上的绝对位置
    newGroup.set({ left: origLeft, top: origTop })

    canvas.add(newGroup)
    canvas.setActiveObject(newGroup)
    canvas.requestRenderAll()
    onObjectAdded?.(newGroup)
    onObjectModified?.()
  }

  return {
    applyTool,
    applyDrawingSettings,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleObjectDblClick,
    createStickyNoteGroup
  }
}
