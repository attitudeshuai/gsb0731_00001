import { defineStore } from 'pinia'
import { markRaw, reactive, ref, shallowRef } from 'vue'
import type { Canvas } from 'fabric'
import type { OperationRecord } from '../types'

export type ToolName =
  | 'select'
  | 'pan'
  | 'brush'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'text'
  | 'note'

export interface LayerItem {
  uid: string
  label: string
  locked: boolean
  hidden: boolean
}

export interface RemoteCursor {
  x: number
  y: number
  color: string
  stale: boolean
  lastSeen: number
}

export const useBoardStore = defineStore('board', () => {
  const canvas = shallowRef<Canvas | null>(null)
  const boardId = ref('')
  const title = ref('白板')
  const loading = ref(false)

  const activeTool = ref<ToolName>('select')
  const brushColor = ref('#2563eb')
  const brushWidth = ref(4)
  const brushOpacity = ref(1)
  const noteColor = ref('yellow')

  const zoom = ref(1)
  const viewportVersion = ref(0)

  const layers = shallowRef<LayerItem[]>([])
  const onlineUsers = ref<string[]>([])
  const cursors = ref<Record<string, RemoteCursor>>({})
  const operations = shallowRef<OperationRecord[]>([])

  const canUndo = ref(false)
  const canRedo = ref(false)
  const showLayers = ref(true)
  const showHistory = ref(false)

  const selectedNodeUid = ref('')
  const hasRootNode = ref(false)

  const noteModal = reactive({ visible: false, uid: '', markdown: '', color: 'yellow' })
  const nodeModal = reactive({
    visible: false,
    nodeUid: '',
    content: '',
    fill: '#ffffff',
    stroke: '#3b82f6',
    fontSize: 14,
  })

  function setCanvas(c: Canvas | null) {
    canvas.value = c ? markRaw(c) : null
  }

  function resetTransient() {
    boardId.value = ''
    title.value = '白板'
    loading.value = false
    activeTool.value = 'select'
    zoom.value = 1
    viewportVersion.value = 0
    layers.value = []
    onlineUsers.value = []
    cursors.value = {}
    operations.value = []
    canUndo.value = false
    canRedo.value = false
    selectedNodeUid.value = ''
    hasRootNode.value = false
    noteModal.visible = false
    nodeModal.visible = false
  }

  return {
    canvas,
    boardId,
    title,
    loading,
    activeTool,
    brushColor,
    brushWidth,
    brushOpacity,
    noteColor,
    zoom,
    viewportVersion,
    layers,
    onlineUsers,
    cursors,
    operations,
    canUndo,
    canRedo,
    showLayers,
    showHistory,
    selectedNodeUid,
    hasRootNode,
    noteModal,
    nodeModal,
    setCanvas,
    resetTransient,
  }
})
