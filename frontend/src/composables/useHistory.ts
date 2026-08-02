import { fabric } from 'fabric'
import { useCanvasStore } from '@/stores/canvas'

// 撤销重做逻辑 composable：保存 Fabric JSON 快照
export function useHistory(
  getCanvas: () => fabric.Canvas | null,
  onSnapshotApplied?: () => void,
  onBeforeApply?: () => void
) {
  const canvasStore = useCanvasStore()

  // 保存当前画布状态快照
  function saveSnapshot(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const json = JSON.stringify(canvas.toJSON(['data', 'id']))
    canvasStore.addHistory(json)
  }

  // 撤销
  function undo(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const snapshot = canvasStore.popUndoSnapshot()
    onBeforeApply?.()
    if (snapshot === null) {
      // 没有更早的历史，清空画布
      canvas.clear()
      canvas.backgroundColor = '#1e293b'
      canvas.requestRenderAll()
      onSnapshotApplied?.()
      return
    }
    canvas.loadFromJSON(JSON.parse(snapshot), () => {
      canvas.renderAll()
      canvas.requestRenderAll()
      onSnapshotApplied?.()
    })
  }

  // 重做
  function redo(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const snapshot = canvasStore.popRedoSnapshot()
    if (!snapshot) return
    onBeforeApply?.()
    canvas.loadFromJSON(JSON.parse(snapshot), () => {
      canvas.renderAll()
      canvas.requestRenderAll()
      onSnapshotApplied?.()
    })
  }

  // 初始化：保存初始空状态
  function initHistory(): void {
    canvasStore.clearHistory()
    saveSnapshot()
  }

  return {
    saveSnapshot,
    undo,
    redo,
    initHistory
  }
}
