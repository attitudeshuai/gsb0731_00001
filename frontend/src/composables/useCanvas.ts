import { ref, onUnmounted, type Ref } from 'vue'
import { fabric } from 'fabric'
import { useCanvasStore } from '@/stores/canvas'

// 画布逻辑 composable：封装 Fabric.js 初始化、平移、缩放
export function useCanvas(canvasEl: Ref<HTMLCanvasElement | null>) {
  const canvas = ref<fabric.Canvas | null>(null)
  const canvasStore = useCanvasStore()

  let isPanning = false
  let isSpacePressed = false
  let lastPosX = 0
  let lastPosY = 0

  // 初始化 Fabric Canvas
  function initCanvas(): fabric.Canvas | null {
    if (!canvasEl.value) return null

    const fabricCanvas = new fabric.Canvas(canvasEl.value, {
      width: window.innerWidth - 200,
      height: window.innerHeight - 120,
      backgroundColor: '#1e293b',
      selection: true,
      preserveObjectStacking: true
    })

    canvas.value = fabricCanvas
    setupPanAndZoom(fabricCanvas)
    setupKeyboardHandlers()

    return fabricCanvas
  }

  // 设置画布平移和缩放
  function setupPanAndZoom(fabricCanvas: fabric.Canvas): void {
    // 鼠标滚轮缩放
    fabricCanvas.on('mouse:wheel', (opt: fabric.IEvent) => {
      const e = opt.e as WheelEvent
      e.preventDefault()
      e.stopPropagation()

      const delta = e.deltaY
      let zoom = fabricCanvas.getZoom()
      zoom *= 0.999 ** delta
      zoom = Math.min(Math.max(zoom, 0.1), 5)

      canvasStore.setZoom(zoom)

      const point = new fabric.Point(e.offsetX, e.offsetY)
      fabricCanvas.zoomToPoint(point, zoom)
    })

    // 中键或空格+拖拽平移
    fabricCanvas.on('mouse:down', (opt: fabric.IEvent) => {
      const e = opt.e as MouseEvent
      if (e.button === 1 || (e.button === 0 && isSpacePressed)) {
        isPanning = true
        fabricCanvas.selection = false
        lastPosX = e.clientX
        lastPosY = e.clientY
        fabricCanvas.setCursor('grabbing')
      }
    })

    fabricCanvas.on('mouse:move', (opt: fabric.IEvent) => {
      if (!isPanning) return
      const e = opt.e as MouseEvent
      const vpt = fabricCanvas.viewportTransform
      if (vpt) {
        vpt[4] += e.clientX - lastPosX
        vpt[5] += e.clientY - lastPosY
        fabricCanvas.requestRenderAll()
      }
      lastPosX = e.clientX
      lastPosY = e.clientY
    })

    fabricCanvas.on('mouse:up', () => {
      if (isPanning) {
        isPanning = false
        fabricCanvas.selection = true
        fabricCanvas.setCursor('default')
      }
    })
  }

  // 键盘事件：空格平移、删除键删除选中对象
  function setupKeyboardHandlers(): void {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Space' && !isSpacePressed) {
      isSpacePressed = true
      if (canvas.value) canvas.value.setCursor('grab')
    }
    // 删除选中对象
    if ((e.code === 'Delete' || e.code === 'Backspace') && canvas.value) {
      const active = canvas.value.getActiveObjects()
      if (active.length > 0) {
        const target = e.target as HTMLElement
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return
        }
        active.forEach((obj) => canvas.value?.remove(obj))
        canvas.value.discardActiveObject()
        canvas.value.requestRenderAll()
      }
    }
  }

  function onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space') {
      isSpacePressed = false
      if (canvas.value) canvas.value.setCursor('default')
    }
  }

  // 调整画布大小
  function resizeCanvas(width: number, height: number): void {
    if (canvas.value) {
      canvas.value.setDimensions({ width, height })
      canvas.value.requestRenderAll()
    }
  }

  // 销毁画布
  function destroyCanvas(): void {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    if (canvas.value) {
      canvas.value.dispose()
      canvas.value = null
    }
  }

  onUnmounted(() => {
    destroyCanvas()
  })

  return {
    canvas,
    initCanvas,
    resizeCanvas,
    destroyCanvas
  }
}
