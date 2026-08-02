import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { ToolType, DrawingSettings, LayerItem } from '@/types'

// 画布状态 Store：工具、绘制设置、缩放、历史记录、图层
export const useCanvasStore = defineStore('canvas', () => {
  const currentTool = ref<ToolType>('select')
  const drawingSettings = ref<DrawingSettings>({
    color: '#1f2937',
    strokeWidth: 3,
    opacity: 1,
    fillColor: 'transparent'
  })
  const zoom = ref(1)
  const undoStack = ref<string[]>([])
  const redoStack = ref<string[]>([])
  const layers = ref<LayerItem[]>([])
  const maxHistorySize = 50
  // 撤销/重做请求信号，CanvasBoard 监听后调用 history.undo/redo 真正执行
  const undoRequest = ref(0)
  const redoRequest = ref(0)
  const saveRequest = ref(0)

  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  // 设置当前工具
  function setTool(tool: ToolType): void {
    currentTool.value = tool
  }

  // 设置颜色
  function setColor(color: string): void {
    drawingSettings.value.color = color
  }

  // 设置填充颜色
  function setFillColor(fillColor: string): void {
    drawingSettings.value.fillColor = fillColor
  }

  // 设置画笔粗细
  function setStrokeWidth(width: number): void {
    drawingSettings.value.strokeWidth = width
  }

  // 设置透明度
  function setOpacity(opacity: number): void {
    drawingSettings.value.opacity = opacity
  }

  // 设置缩放
  function setZoom(value: number): void {
    zoom.value = Math.min(Math.max(value, 0.1), 5)
  }

  // 放大
  function zoomIn(): void {
    setZoom(zoom.value + 0.1)
  }

  // 缩小
  function zoomOut(): void {
    setZoom(zoom.value - 0.1)
  }

  // 重置缩放
  function resetZoom(): void {
    zoom.value = 1
  }

  // 添加历史记录快照
  function addHistory(snapshot: string): void {
    undoStack.value.push(snapshot)
    if (undoStack.value.length > maxHistorySize) {
      undoStack.value.shift()
    }
    redoStack.value = []
  }

  // 撤销请求：由 Toolbar 触发，CanvasBoard 监听后真正执行 loadFromJSON
  function undo(): void {
    if (undoStack.value.length === 0) return
    undoRequest.value += 1
  }

  // 重做请求
  function redo(): void {
    if (redoStack.value.length === 0) return
    redoRequest.value += 1
  }

  // 手动保存请求：由 Toolbar 触发，CanvasBoard 监听后序列化画布并提交
  function requestSave(): void {
    saveRequest.value += 1
  }

  // 内部：弹出撤销栈顶并返回要恢复的快照（供 useHistory 调用）
  function popUndoSnapshot(): string | null {
    if (undoStack.value.length === 0) return null
    const current = undoStack.value.pop()!
    redoStack.value.push(current)
    return undoStack.value.length > 0 ? undoStack.value[undoStack.value.length - 1] : null
  }

  // 内部：弹出重做栈顶并返回要恢复的快照
  function popRedoSnapshot(): string | null {
    if (redoStack.value.length === 0) return null
    const snapshot = redoStack.value.pop()!
    undoStack.value.push(snapshot)
    return snapshot
  }

  // 清空历史记录
  function clearHistory(): void {
    undoStack.value = []
    redoStack.value = []
  }

  // 同步图层列表
  function setLayers(newLayers: LayerItem[]): void {
    layers.value = newLayers
  }

  // 更新单个图层状态
  function updateLayer(id: string, updates: Partial<LayerItem>): void {
    const layer = layers.value.find((l) => l.id === id)
    if (layer) {
      Object.assign(layer, updates)
    }
  }

  // 重置画布状态
  function resetCanvas(): void {
    currentTool.value = 'select'
    zoom.value = 1
    undoStack.value = []
    redoStack.value = []
    layers.value = []
    undoRequest.value = 0
    redoRequest.value = 0
    saveRequest.value = 0
    drawingSettings.value = {
      color: '#1f2937',
      strokeWidth: 3,
      opacity: 1,
      fillColor: 'transparent'
    }
  }

  return {
    currentTool,
    drawingSettings,
    zoom,
    undoStack,
    redoStack,
    layers,
    undoRequest,
    redoRequest,
    saveRequest,
    canUndo,
    canRedo,
    setTool,
    setColor,
    setFillColor,
    setStrokeWidth,
    setOpacity,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    addHistory,
    undo,
    redo,
    requestSave,
    popUndoSnapshot,
    popRedoSnapshot,
    clearHistory,
    setLayers,
    updateLayer,
    resetCanvas
  }
})
