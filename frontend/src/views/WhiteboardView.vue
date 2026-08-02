<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { jsPDF } from 'jspdf'
import Toolbar from '@/components/Toolbar.vue'
import LayersPanel from '@/components/LayersPanel.vue'
import OnlineUsers from '@/components/OnlineUsers.vue'
import { useAuthStore } from '@/stores/auth'
import { useSpaceStore } from '@/stores/space'
import { api } from '@/api/client'
import { useWhiteboardCanvas, type Tool, type LocalChange } from '@/composables/useWhiteboardCanvas'
import { useCollaboration, type RemoteOperation } from '@/composables/useCollaboration'
import { MindmapEngine, type MindmapEvent } from '@/composables/mindmapEngine'
import { useHistory } from '@/composables/useHistory'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const spaceStore = useSpaceStore()

const boardId = Number(route.params.boardId)
const spaceId = Number(route.params.spaceId)

const canvasEl = ref<HTMLCanvasElement | null>(null)
const containerEl = ref<HTMLDivElement | null>(null)
const boardTitle = ref('Untitled')
const objects = ref<any[]>([])
const showHistory = ref(false)
const history = ref<any[]>([])
const mindmapLayout = ref<'tree' | 'fishbone'>('tree')
const undoLabel = ref<string>('')
const redoLabel = ref<string>('')

let canvasEngine: ReturnType<typeof useWhiteboardCanvas> | null = null
let collab: ReturnType<typeof useCollaboration> | null = null
let mindmap: MindmapEngine | null = null

const rootHistory = useHistory()

const onlineUsersList = computed(() => {
  if (!collab) return []
  const list = Array.from(collab.onlineUsers.value.values())
  if (auth.user) {
    list.unshift({ userId: auth.user.id, username: auth.user.username + ' (you)', color: auth.user.avatarColor })
  }
  return list
})

const cursorsList = computed(() => {
  if (!collab) return []
  return Array.from(collab.cursors.value.values())
})

function refreshHistoryLabels() {
  const undoStack = rootHistory.undoStack.value
  const redoStack = rootHistory.redoStack.value
  undoLabel.value = undoStack.length ? undoStack[undoStack.length - 1].label : ''
  redoLabel.value = redoStack.length ? redoStack[redoStack.length - 1].label : ''
}

function recordHistory(entry: any) {
  rootHistory.push(entry)
  refreshHistoryLabels()
}

function persistAndBroadcastCanvas(change: LocalChange) {
  objects.value = canvasEngine?.getObjectsList() || []
  if (change.op === 'delete') {
    api.deleteObject(boardId, change.obj.objectId).catch(console.error)
    collab?.sendOperation('canvas-delete', change.obj.objectId, {
      scope: 'canvas',
      action: 'delete',
      objectId: change.obj.objectId
    }, Date.now())
  } else {
    api.upsertObject(boardId, change.obj.objectId, change.obj).catch(console.error)
    collab?.sendOperation('canvas-upsert', change.obj.objectId, {
      scope: 'canvas',
      action: 'upsert',
      object: change.obj
    }, Date.now())
  }
  saveThumbnail()
}

function handleMindmapEvent(event: MindmapEvent) {
  if (event.action === 'upsert' && event.node) {
    api.upsertNode(boardId, event.node.nodeId, event.node).catch(console.error)
    collab?.sendOperation('mindmap-upsert', event.node.nodeId, {
      scope: 'mindmap',
      action: 'upsert',
      node: event.node
    }, Date.now())
  } else if (event.action === 'delete' && event.nodeId) {
    api.deleteNode(boardId, event.nodeId).catch(console.error)
    collab?.sendOperation('mindmap-delete', event.nodeId, {
      scope: 'mindmap',
      action: 'delete',
      nodeId: event.nodeId
    }, Date.now())
  } else if (event.action === 'layout' && event.layout) {
    collab?.sendOperation('mindmap-layout', 'layout', {
      scope: 'mindmap',
      action: 'layout',
      layout: event.layout
    }, Date.now())
  }
}

function handleCursor(x: number, y: number) {
  collab?.sendCursor(x, y)
}

function applyRemoteOperation(op: RemoteOperation) {
  const payload = op.payload || {}
  if (op.opType === 'inverse') {
    applyBroadcast(payload)
    saveThumbnail()
    return
  }
  if (payload.scope === 'mindmap') {
    applyMindmapBroadcast(payload)
  } else if (payload.scope === 'canvas') {
    applyCanvasBroadcast(payload)
  }
  saveThumbnail()
}

function applyBroadcast(payload: any) {
  if (payload.scope === 'mindmap') {
    applyMindmapBroadcast(payload)
  } else if (payload.scope === 'canvas') {
    applyCanvasBroadcast(payload)
  }
}

function applyMindmapBroadcast(payload: any) {
  if (!mindmap) return
  switch (payload.action) {
    case 'upsert':
      if (payload.node) mindmap.applyRemoteUpsert(payload.node)
      break
    case 'delete':
      if (payload.nodeId) mindmap.applyRemoteDelete(payload.nodeId)
      break
    case 'layout':
      if (payload.layout) {
        mindmap.applyRemoteLayout(payload.layout)
        mindmapLayout.value = payload.layout
      }
      break
    case 'set-title':
      if (payload.data?.nodeId) mindmap.applyRemoteSetTitle(payload.data.nodeId, payload.data.title)
      break
    case 'set-collapsed':
      if (payload.data?.nodeId) mindmap.applyRemoteSetCollapsed(payload.data.nodeId, payload.data.collapsed)
      break
    case 'upsert-many':
      if (Array.isArray(payload.data?.nodes)) mindmap.applyRemoteUpsertMany(payload.data.nodes)
      break
  }
}

function applyCanvasBroadcast(payload: any) {
  if (!canvasEngine) return
  switch (payload.action) {
    case 'upsert':
      if (payload.object) {
        canvasEngine.applyRemoteUpsert(payload.object)
        objects.value = canvasEngine.getObjectsList()
      }
      break
    case 'delete':
      if (payload.objectId || payload.data?.objectId) {
        canvasEngine.applyRemoteDelete(payload.objectId || payload.data.objectId)
        objects.value = canvasEngine.getObjectsList()
      }
      break
    case 'upsert-many':
      if (Array.isArray(payload.data?.objects)) {
        canvasEngine.applyRemoteUpsertMany(payload.data.objects)
        objects.value = canvasEngine.getObjectsList()
      }
      break
    case 'set-lock':
      canvasEngine.applyRemoteSetLock(payload.data.objectId, payload.data.locked)
      break
    case 'set-visibility':
      canvasEngine.applyRemoteSetVisibility(payload.data.objectId, payload.data.visible)
      break
    case 'set-zindex':
      canvasEngine.applyRemoteSetZIndex(payload.data.objectId, payload.data.zIndex)
      break
    case 'delete-many':
      if (Array.isArray(payload.data?.objectIds)) {
        canvasEngine.applyRemoteDeleteMany(payload.data.objectIds)
        objects.value = canvasEngine.getObjectsList()
      }
      break
  }
}

onMounted(async () => {
  await auth.fetchMe()
  await spaceStore.fetchSpace(spaceId)
  const board = await spaceStore.fetchBoard(spaceId, boardId)
  boardTitle.value = board.title

  await nextTick()
  if (!canvasEl.value || !containerEl.value) return

  const rect = containerEl.value.getBoundingClientRect()

  canvasEngine = useWhiteboardCanvas(
    canvasEl.value,
    persistAndBroadcastCanvas,
    recordHistory,
    handleCursor
  )
  canvasEngine.resize(rect.width, rect.height)

  mindmap = new MindmapEngine(canvasEngine.canvas, handleMindmapEvent, recordHistory)

  const snapshot = await api.getSnapshot(boardId)
  canvasEngine.loadSnapshot(snapshot.objects)
  objects.value = snapshot.objects
  if (snapshot.mindmap && snapshot.mindmap.length > 0) {
    mindmap.loadFromData(snapshot.mindmap)
    if (snapshot.mindmap[0].layout) {
      mindmapLayout.value = snapshot.mindmap[0].layout as 'tree' | 'fishbone'
    }
  }

  collab = useCollaboration(boardId, computed(() => auth.user))
  collab.connect(
    applyRemoteOperation,
    () => {},
    () => {},
    () => {}
  )

  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', handleKeydown)
})

function handleResize() {
  if (!containerEl.value || !canvasEngine) return
  const rect = containerEl.value.getBoundingClientRect()
  canvasEngine.resize(rect.width, rect.height)
}

async function performUndo() {
  const entry = await rootHistory.undo()
  if (entry) {
    await afterHistoryChange(entry)
    collab?.sendOperation('inverse', entry.scope, entry.broadcast, Date.now())
  }
  refreshHistoryLabels()
}

async function performRedo() {
  const entry = await rootHistory.redo()
  if (entry) {
    await afterHistoryChange(entry)
    const forward = entry.redoBroadcast || entry.broadcast
    collab?.sendOperation('inverse', entry.scope, forward, Date.now())
  }
  refreshHistoryLabels()
}

async function afterHistoryChange(_entry: any) {
  await new Promise(resolve => setTimeout(resolve, 30))
  objects.value = canvasEngine?.getObjectsList() || []
  saveThumbnail()
}

function handleKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement
  const isEditing = target && (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    target.classList.contains('textbox')
  )
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    if (isEditing) return
    e.preventDefault()
    performUndo()
  } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    if (isEditing) return
    e.preventDefault()
    performRedo()
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditing) {
    const nodeId = selectedNodeId()
    if (nodeId) {
      e.preventDefault()
      mindmap?.deleteNode(nodeId)
    } else if (canvasEngine?.getActiveObjectInfo()) {
      e.preventDefault()
      canvasEngine.deleteSelected()
    }
  }
}

function setTool(tool: Tool) {
  canvasEngine?.setTool(tool)
  if (tool === 'mindmap') {
    const center = { x: (containerEl.value?.clientWidth || 800) / 2, y: (containerEl.value?.clientHeight || 600) / 2 }
    if (!mindmap?.getRootId()) {
      const root = mindmap?.createRoot(center.x, center.y)
      if (root) {
        mindmap?.addChild(root)
        mindmap?.addChild(root)
      }
    }
    canvasEngine?.setTool('select')
  }
}

function selectedNodeId(): string | null {
  const active = (canvasEngine as any)?.canvas?.getActiveObject?.()
  return active ? (mindmap?.getNodeIdFromObject(active) || null) : null
}

function addChild() {
  const nodeId = selectedNodeId()
  if (nodeId) {
    mindmap?.addChild(nodeId)
  } else {
    const root = mindmap?.getRootId()
    if (root) mindmap?.addChild(root)
  }
}

function addSibling() {
  const nodeId = selectedNodeId()
  if (nodeId) mindmap?.addSibling(nodeId)
}

function deleteNode() {
  const nodeId = selectedNodeId()
  if (nodeId) mindmap?.deleteNode(nodeId)
}

function toggleCollapse() {
  const nodeId = selectedNodeId()
  if (nodeId) mindmap?.toggleCollapse(nodeId)
}

function setLayout(layout: 'tree' | 'fishbone') {
  mindmapLayout.value = layout
  mindmap?.setLayout(layout)
}

function exportBoard(format: 'png' | 'svg' | 'pdf') {
  if (!canvasEngine) return
  if (format === 'png') {
    const dataUrl = canvasEngine.exportPNG()
    downloadDataUrl(dataUrl, `whiteboard-${boardId}.png`)
  } else if (format === 'svg') {
    const svg = canvasEngine.exportSVG()
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `whiteboard-${boardId}.svg`
    a.click()
    URL.revokeObjectURL(url)
  } else if (format === 'pdf') {
    const dataUrl = canvasEngine.exportPNG()
    const canvas = canvasEngine.canvas
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [canvas.width || 800, canvas.height || 600] })
    pdf.addImage(dataUrl, 'PNG', 0, 0, canvas.width || 800, canvas.height || 600)
    pdf.save(`whiteboard-${boardId}.pdf`)
  }
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.click()
}

let thumbnailTimer: any = null
function saveThumbnail() {
  clearTimeout(thumbnailTimer)
  thumbnailTimer = setTimeout(() => {
    if (!canvasEngine) return
    try {
      const dataUrl = canvasEngine.exportPNG()
      api.updateBoard(spaceId, boardId, { thumbnail: dataUrl.slice(0, 50000) }).catch(() => {})
    } catch {
      // ignore thumbnail failures
    }
  }, 2000)
}

async function renameTitle() {
  const newTitle = prompt('Rename whiteboard:', boardTitle.value)
  if (newTitle && newTitle.trim()) {
    boardTitle.value = newTitle.trim()
    await api.updateBoard(spaceId, boardId, { title: boardTitle.value })
  }
}

async function loadHistory() {
  history.value = await api.getHistory(boardId, 50)
  showHistory.value = true
}

function layerAction(action: 'bring-forward' | 'send-backward' | 'toggle-lock' | 'toggle-visibility' | 'delete', objectId: string) {
  const active = canvasEngine?.canvas.getObjects().find((o: any) => o.objectId === objectId)
  if (!active) return
  canvasEngine?.canvas.setActiveObject(active)
  if (action === 'bring-forward') canvasEngine?.bringForward()
  else if (action === 'send-backward') canvasEngine?.sendBackward()
  else if (action === 'toggle-lock') canvasEngine?.toggleLock()
  else if (action === 'toggle-visibility') canvasEngine?.toggleVisibility()
  else if (action === 'delete') canvasEngine?.deleteSelected()
  objects.value = canvasEngine?.getObjectsList() || []
}

onUnmounted(() => {
  collab?.leave()
  canvasEngine?.dispose()
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="editor">
    <header class="editor-header">
      <div class="left">
        <button class="btn-ghost" @click="router.push(`/spaces/${spaceId}`)">&larr; Back</button>
        <h2 class="title" @click="renameTitle" title="Click to rename">{{ boardTitle }}</h2>
      </div>
      <div class="center">
        <OnlineUsers :users="onlineUsersList" />
      </div>
      <div class="right">
        <span v-if="undoLabel" class="hint" :title="`Undo: ${undoLabel}`">↶ {{ undoLabel }}</span>
        <button class="btn-ghost" @click="loadHistory">History</button>
      </div>
    </header>

    <Toolbar
      :current-tool="canvasEngine?.currentTool.value || 'select'"
      :settings="canvasEngine?.settings.value || { stroke: '#1f2937', fill: 'transparent', strokeWidth: 3, opacity: 1, fontSize: 20, stickyColor: '#fde68a' }"
      :zoom="canvasEngine?.zoom.value || 1"
      @set-tool="setTool"
      @set-settings="(p: any) => canvasEngine?.setSettings(p)"
      @undo="performUndo"
      @redo="performRedo"
      @delete="canvasEngine?.deleteSelected(); objects = canvasEngine?.getObjectsList() || []"
      @zoom="(v: number) => canvasEngine?.setZoom(v)"
      @reset-view="canvasEngine?.resetView()"
      @export="exportBoard"
    />

    <div class="mindmap-bar" v-if="(canvasEngine?.currentTool.value || 'select') === 'select' && mindmap">
      <span class="mm-label">Mind map:</span>
      <button class="btn-ghost" @click="addChild">+ Child</button>
      <button class="btn-ghost" @click="addSibling">+ Sibling</button>
      <button class="btn-ghost" @click="toggleCollapse">Collapse/Expand</button>
      <button class="btn-ghost danger" @click="deleteNode">Delete node</button>
      <span class="divider"></span>
      <button class="btn-ghost" :class="{ active: mindmapLayout === 'tree' }" @click="setLayout('tree')">Tree</button>
      <button class="btn-ghost" :class="{ active: mindmapLayout === 'fishbone' }" @click="setLayout('fishbone')">Fishbone</button>
    </div>

    <div class="workspace">
      <div ref="containerEl" class="canvas-container">
        <canvas ref="canvasEl"></canvas>
        <div class="cursors-layer">
          <div v-for="c in cursorsList" :key="c.userId" class="remote-cursor"
               :style="{ left: c.x + 'px', top: c.y + 'px', color: c.color }">
            <svg width="18" height="22" viewBox="0 0 18 22" fill="currentColor">
              <path d="M0 0 L0 18 L5 13 L8 20 L11 18 L8 12 L15 12 Z" />
            </svg>
            <span class="cursor-label" :style="{ background: c.color }">{{ c.username }}</span>
          </div>
        </div>
      </div>
      <LayersPanel :objects="objects"
        @bring-forward="(id: string) => layerAction('bring-forward', id)"
        @send-backward="(id: string) => layerAction('send-backward', id)"
        @toggle-lock="(id: string) => layerAction('toggle-lock', id)"
        @toggle-visibility="(id: string) => layerAction('toggle-visibility', id)"
        @delete="(id: string) => layerAction('delete', id)" />
    </div>

    <div v-if="showHistory" class="modal-backdrop" @click.self="showHistory = false">
      <div class="card history-modal">
        <h2>Operation history</h2>
        <div class="history-list">
          <div v-for="h in history" :key="h.version" class="history-item">
            <span class="version">v{{ h.version }}</span>
            <span class="op">{{ h.opType }}</span>
            <span class="obj">{{ h.objectId?.slice(0, 8) }}</span>
            <span class="time">{{ new Date(h.createdAt).toLocaleString() }}</span>
          </div>
          <div v-if="history.length === 0" class="muted">No operations yet.</div>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="showHistory = false">Close</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.editor { display: flex; flex-direction: column; height: 100vh; background: var(--bg); }
.editor-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 16px; background: #fff; border-bottom: 1px solid var(--border);
}
.left, .right { display: flex; align-items: center; gap: 12px; }
.title { margin: 0; font-size: 16px; cursor: pointer; }
.center { flex: 1; display: flex; justify-content: center; }
.hint { font-size: 12px; color: var(--muted); }

.mindmap-bar {
  display: flex; align-items: center; gap: 4px;
  padding: 4px 12px; background: #fafafa; border-bottom: 1px solid var(--border);
  font-size: 13px;
}
.mm-label { color: var(--muted); margin-right: 8px; }
.mindmap-bar .btn-ghost { padding: 4px 10px; font-size: 12px; }
.mindmap-bar .btn-ghost.active { background: #eef2ff; color: var(--primary); }
.mindmap-bar .danger { color: var(--danger); }
.divider { width: 1px; height: 20px; background: var(--border); margin: 0 8px; }

.workspace { flex: 1; display: flex; overflow: hidden; }
.canvas-container { flex: 1; position: relative; overflow: hidden; background: #f9fafb; }
.canvas-container canvas { display: block; }

.cursors-layer { position: absolute; inset: 0; pointer-events: none; }
.remote-cursor { position: absolute; transition: left 0.08s linear, top 0.08s linear; z-index: 1000; }
.cursor-label {
  position: absolute; left: 14px; top: 14px;
  color: #fff; font-size: 11px; padding: 1px 6px; border-radius: 3px;
  white-space: nowrap;
}

.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 100;
}
.history-modal { width: 520px; max-height: 70vh; padding: 24px; display: flex; flex-direction: column; }
.history-modal h2 { margin: 0 0 16px; }
.history-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.history-item { display: flex; gap: 12px; padding: 8px; border-radius: 4px; font-size: 13px; }
.history-item:hover { background: #f3f4f6; }
.version { font-weight: 600; color: var(--primary); min-width: 50px; }
.op { text-transform: uppercase; font-size: 11px; background: #eef2ff; color: var(--primary); padding: 2px 6px; border-radius: 3px; }
.obj { font-family: monospace; color: var(--muted); flex: 1; }
.time { color: var(--muted); font-size: 12px; }
.modal-actions { display: flex; justify-content: flex-end; margin-top: 16px; }
.muted { color: var(--muted); }
</style>
