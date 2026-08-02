<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { fabric } from 'fabric'
import { useCanvas } from '@/composables/useCanvas'
import { useDrawing } from '@/composables/useDrawing'
import { useHistory } from '@/composables/useHistory'
import { useExport } from '@/composables/useExport'
import { useCollaboration } from '@/composables/useCollaboration'
import { useCanvasStore } from '@/stores/canvas'
import { useWhiteboardStore } from '@/stores/whiteboard'
import { useCollaborationStore } from '@/stores/collaboration'
import { useAuthStore } from '@/stores/auth'
import type { OperationMessage, LayerItem } from '@/types'

const canvasEl = ref<HTMLCanvasElement | null>(null)
const containerRef = ref<HTMLDivElement | null>(null)

const canvasStore = useCanvasStore()
const whiteboardStore = useWhiteboardStore()
const collaborationStore = useCollaborationStore()
const authStore = useAuthStore()

const { canvas, initCanvas, resizeCanvas, destroyCanvas } = useCanvas(canvasEl)

const {
  isApplyingRemote,
  initObjectData,
  ensureObjectId,
  incrementVersion,
  serializeObject,
  applyRemoteOperation,
  findObjectById
} = useCollaboration(() => canvas.value)

const history = useHistory(
  () => canvas.value,
  () => {
    syncLayers()
    debouncedSave()
    setTimeout(() => {
      isApplyingRemote.value = false
    }, 0)
  },
  () => {
    isApplyingRemote.value = true
  }
)

const { applyTool, applyDrawingSettings, handleMouseDown, handleMouseMove, handleMouseUp, handleObjectDblClick } =
  useDrawing(
    () => canvas.value,
    (obj: fabric.Object) => {
      history.saveSnapshot()
      broadcastObjectAdd(obj)
      syncLayers()
      debouncedSave()
    },
    () => {
      history.saveSnapshot()
      syncLayers()
      debouncedSave()
    }
  )
const exporter = useExport(() => canvas.value)

let saveTimer: ReturnType<typeof setTimeout> | null = null

// 防抖保存画布内容到后端
function debouncedSave(): void {
  if (!canvas.value || !whiteboardStore.currentWhiteboard) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    if (!canvas.value || !whiteboardStore.currentWhiteboard) return
    const json = JSON.stringify(canvas.value.toJSON(['data', 'id']))
    void whiteboardStore.saveContent(whiteboardStore.currentWhiteboard.id, json)
  }, 1500)
}

// 同步图层列表
function syncLayers(): void {
  if (!canvas.value) return
  const objects = canvas.value.getObjects()
  const layers: LayerItem[] = objects.map((obj, index) => ({
    id: (obj.data?.id as string) || `obj-${index}`,
    name: getObjectName(obj),
    type: obj.type || 'object',
    visible: obj.visible !== false,
    locked: obj.lockMovementX === true && obj.lockMovementY === true
  }))
  canvasStore.setLayers(layers)
}

function getObjectName(obj: fabric.Object): string {
  if (obj.data?.name) return obj.data.name as string
  const typeNames: Record<string, string> = {
    rect: '矩形',
    circle: '圆形',
    path: '路径',
    line: '直线',
    textbox: '文本',
    group: '便签'
  }
  return typeNames[obj.type || ''] || '对象'
}

function isDirectCanvasChild(obj: fabric.Object): boolean {
  return canvas.value?.getObjects().includes(obj) ?? false
}

// 广播单个对象的添加
function broadcastObjectAdd(obj: fabric.Object): void {
  if (isApplyingRemote.value || !authStore.user) return
  if (!isDirectCanvasChild(obj)) return
  initObjectData(obj, authStore.user.id)
  const message: OperationMessage = {
    type: 'add',
    userId: authStore.user.id,
    username: authStore.user.username,
    objectId: obj.data.id as string,
    object: serializeObject(obj),
    version: obj.data.version as number,
    timestamp: new Date().toISOString()
  }
  collaborationStore.sendOperation(message)
}

// 广播单个对象的修改
// 注意：不在此处检查 isDirectCanvasChild，因为多选拖动时子对象暂时在 ActiveSelection 内部。
// 调用方（object:modified 事件处理器）负责对单选场景做归属校验。
function broadcastObjectModify(obj: fabric.Object): void {
  if (isApplyingRemote.value || !authStore.user) return
  if (!obj.data?.id) return
  const version = incrementVersion(obj, authStore.user.id)
  const message: OperationMessage = {
    type: 'modify',
    userId: authStore.user.id,
    username: authStore.user.username,
    objectId: obj.data.id as string,
    object: serializeObject(obj),
    version,
    timestamp: new Date().toISOString()
  }
  collaborationStore.sendOperation(message)
}

// 广播 ActiveSelection 中子对象的修改。
// 子对象在选区内时 left/top 是相对选区中心的坐标，且选区自身的平移/缩放/旋转
// 尚未烘焙到子对象上，直接 toObject() 会发送相对坐标，对端 enliven 后会飞到左上角。
//
// 正确做法与 fabric.Canvas._toObject / _realizeGroupTransformOnObject 一致：
// 先把选区自身的变换矩阵 (selection.calcOwnMatrix()) 通过 addTransformToObject
// 烘焙到子对象上，此时子对象的 left/top/scale/angle 就是“选区解散后”的画布绝对状态，
// 序列化后立即恢复子对象原值，保证本地选区交互不受影响。
function broadcastSelectionChildModify(obj: fabric.Object, selection: fabric.ActiveSelection): void {
  if (isApplyingRemote.value || !authStore.user) return
  const version = incrementVersion(obj, authStore.user.id)

  const layoutProps = ['angle', 'flipX', 'flipY', 'left', 'scaleX', 'scaleY', 'skewX', 'skewY', 'top']
  const original: Record<string, unknown> = {}
  layoutProps.forEach((p) => {
    original[p] = (obj as unknown as Record<string, unknown>)[p]
  })

  ;(fabric.util as unknown as {
    addTransformToObject: (object: fabric.Object, transform: number[]) => void
  }).addTransformToObject(obj, selection.calcOwnMatrix())
  const json = obj.toObject(['data', 'id']) as Record<string, unknown>
  obj.set(original)

  const message: OperationMessage = {
    type: 'modify',
    userId: authStore.user.id,
    username: authStore.user.username,
    objectId: (obj.data?.id as string) ?? '',
    object: json,
    version,
    timestamp: new Date().toISOString()
  }
  collaborationStore.sendOperation(message)
}

// 立即保存画布到后端（工具栏保存按钮触发）
function saveNow(): void {
  if (!canvas.value || !whiteboardStore.currentWhiteboard) return
  if (saveTimer) clearTimeout(saveTimer)
  const json = JSON.stringify(canvas.value.toJSON(['data', 'id']))
  void whiteboardStore.saveContent(whiteboardStore.currentWhiteboard.id, json)
}

// 广播对象删除
function broadcastObjectRemove(objectId: string, version: number): void {
  if (isApplyingRemote.value || !authStore.user) return
  const message: OperationMessage = {
    type: 'remove',
    userId: authStore.user.id,
    username: authStore.user.username,
    objectId,
    version,
    timestamp: new Date().toISOString()
  }
  collaborationStore.sendOperation(message)
}

// 处理远程操作消息
async function handleRemoteOperation(message: OperationMessage): Promise<void> {
  if (message.userId === authStore.user?.id) return
  await applyRemoteOperation(message)
  syncLayers()
  debouncedSave()
}

// 初始加载后为缺少版本信息的对象补齐 ID 与版本（不广播）
function ensureAllObjectsData(): void {
  if (!canvas.value) return
  const user = authStore.user
  if (!user) return
  canvas.value.getObjects().forEach((obj) => {
    initObjectData(obj, user.id)
  })
}

// 初始化画布
onMounted(async () => {
  await nextTick()
  const fabricCanvas = initCanvas()
  if (!fabricCanvas) return

  // 鼠标事件
  fabricCanvas.on('mouse:down', (opt) => handleMouseDown(opt))
  fabricCanvas.on('mouse:move', (opt) => {
    handleMouseMove(opt)
    sendCursorPosition(opt)
  })
  fabricCanvas.on('mouse:up', () => handleMouseUp())
  fabricCanvas.on('object:added', (e) => {
    if (e.target) ensureObjectId(e.target)
  })
  fabricCanvas.on('object:modified', (e) => {
    if (isApplyingRemote.value) return
    const target = e.target
    if (!target) return

    if (target.type === 'activeSelection') {
      // 多选拖动/缩放/旋转：子对象在选区内时 left/top 是相对选区中心的坐标，
      // 选区自身的变换也未烘焙到子对象上，由 broadcastSelectionChildModify
      // 烘焙为画布绝对状态后再序列化发送。
      const selection = target as fabric.ActiveSelection
      selection.getObjects().forEach((obj) => {
        broadcastSelectionChildModify(obj, selection)
      })
    } else if (isDirectCanvasChild(target)) {
      broadcastObjectModify(target)
    }
    history.saveSnapshot()
    debouncedSave()
    syncLayers()
  })
  fabricCanvas.on('object:removed', (e) => {
    if (isApplyingRemote.value) return
    const target = e.target as fabric.Object | undefined
    if (target && target.data?.id && target.data?.version) {
      const objectId = target.data.id as string
      const version = target.data.version as number
      broadcastObjectRemove(objectId, version)
      history.saveSnapshot()
      debouncedSave()
      syncLayers()
    }
  })
  fabricCanvas.on('path:created', (e) => {
    if (isApplyingRemote.value) return
    const path = (e as unknown as { path?: fabric.Object }).path
    if (path) {
      history.saveSnapshot()
      broadcastObjectAdd(path)
      syncLayers()
      debouncedSave()
    }
  })
  fabricCanvas.on('mouse:dblclick', (opt) => handleObjectDblClick(opt))

  // 加载白板内容
  if (whiteboardStore.currentWhiteboard?.content) {
    try {
      const content = JSON.parse(whiteboardStore.currentWhiteboard.content)
      isApplyingRemote.value = true
      fabricCanvas.loadFromJSON(content, () => {
        fabricCanvas.renderAll()
        ensureAllObjectsData()
        syncLayers()
        history.initHistory()
        setTimeout(() => {
          isApplyingRemote.value = false
        }, 0)
      })
    } catch {
      history.initHistory()
    }
  } else {
    history.initHistory()
  }

  applyTool(canvasStore.currentTool)

  // 窗口大小调整
  window.addEventListener('resize', handleResize)
  handleResize()
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  if (saveTimer) clearTimeout(saveTimer)
  destroyCanvas()
})

function handleResize(): void {
  if (containerRef.value) {
    const rect = containerRef.value.getBoundingClientRect()
    resizeCanvas(rect.width, rect.height)
  }
}

// 发送光标位置
function sendCursorPosition(opt: fabric.IEvent): void {
  if (!authStore.user || !canvas.value) return
  const pointer = canvas.value.getPointer(opt.e as MouseEvent)
  collaborationStore.sendCursor({
    userId: authStore.user.id,
    username: authStore.user.username,
    x: pointer.x,
    y: pointer.y,
    color: authStore.user.avatarColor || '#60a5fa'
  })
}

// 监听工具切换
watch(
  () => canvasStore.currentTool,
  (tool) => applyTool(tool)
)

// 监听绘制设置变化
watch(
  () => canvasStore.drawingSettings,
  (settings) => applyDrawingSettings(settings),
  { deep: true }
)

// 监听缩放变化（来自 store）
watch(
  () => canvasStore.zoom,
  (newZoom) => {
    if (canvas.value && Math.abs(canvas.value.getZoom() - newZoom) > 0.01) {
      canvas.value.setZoom(newZoom)
    }
  }
)

// 监听撤销/重做请求（Toolbar 触发 store 计数器）
watch(
  () => canvasStore.undoRequest,
  () => {
    history.undo()
  }
)

watch(
  () => canvasStore.redoRequest,
  () => {
    history.redo()
  }
)

watch(
  () => canvasStore.saveRequest,
  () => {
    saveNow()
  }
)

// 监听远程协作操作
watch(
  () => collaborationStore.incomingOperation,
  (message) => {
    if (message) {
      void handleRemoteOperation(message)
    }
  }
)

// 图层操作
function bringForward(objectId: string): void {
  const obj = findObjectById(objectId)
  if (obj && canvas.value) {
    canvas.value.bringForward(obj)
    canvas.value.requestRenderAll()
    syncLayers()
  }
}

function sendBackward(objectId: string): void {
  const obj = findObjectById(objectId)
  if (obj && canvas.value) {
    canvas.value.sendBackwards(obj)
    canvas.value.requestRenderAll()
    syncLayers()
  }
}

function toggleLock(objectId: string): void {
  const obj = findObjectById(objectId)
  if (obj && canvas.value) {
    const locked = !obj.lockMovementX
    obj.set({
      lockMovementX: locked,
      lockMovementY: locked,
      lockRotation: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      selectable: !locked,
      evented: !locked
    })
    canvas.value.requestRenderAll()
    syncLayers()
  }
}

function toggleVisibility(objectId: string): void {
  const obj = findObjectById(objectId)
  if (obj && canvas.value) {
    obj.visible = !obj.visible
    canvas.value.requestRenderAll()
    syncLayers()
  }
}

// 导出方法
defineExpose({
  exportPng: exporter.exportPng,
  exportSvg: exporter.exportSvg,
  exportPdf: exporter.exportPdf,
  bringForward,
  sendBackward,
  toggleLock,
  toggleVisibility
})
</script>

<template>
  <div ref="containerRef" class="canvas-board-container">
    <canvas ref="canvasEl" class="fabric-canvas"></canvas>
  </div>
</template>
