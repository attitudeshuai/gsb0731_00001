<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, reactive, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { fabric } from 'fabric'
import { whiteboardApi, spaceApi } from '@/api'
import { CollabSocket } from '@/api/socket'
import { CanvasEngine, type ToolName } from '@/composables/canvasEngine'
import { useAuthStore } from '@/stores/auth'
import type { WhiteboardView, Presence, RealtimeMessage, OperationLogView } from '@/types'
import { errMessage, formatLocal, initials } from '@/utils/format'
import { exportPng, exportSvg, exportPdf } from '@/utils/exporters'
import MindmapPanel from '@/components/MindmapPanel.vue'

const props = defineProps<{ whiteboardId: string }>()
const router = useRouter()
const auth = useAuthStore()
const wbId = computed(() => Number(props.whiteboardId))

const board = ref<WhiteboardView | null>(null)
const error = ref('')
const activeTab = ref<'canvas' | 'mindmap'>('canvas')
const mindmapLayout = ref<'TREE' | 'FISHBONE'>('TREE')

// Current user's role in the owning space. VIEWER is read-only.
const role = ref<string>('VIEWER')
const canEdit = computed(() => role.value === 'OWNER' || role.value === 'EDITOR')

const canvasEl = ref<HTMLCanvasElement | null>(null)
const canvasContainer = ref<HTMLDivElement | null>(null)
const mindmapRef = ref<InstanceType<typeof MindmapPanel> | null>(null)

let engine: CanvasEngine | null = null
let socket: CollabSocket | null = null
let cursorThrottle = 0

const currentTool = ref<ToolName>('select')
const strokeColor = ref('#1f2530')
const fillColor = ref('transparent')
const strokeWidth = ref(3)
const opacity = ref(1)
const canUndo = ref(false)
const canRedo = ref(false)
const hasSelection = ref(false)

const onlineUsers = ref<Presence[]>([])
const remoteCursors = reactive<Record<number, { x: number; y: number; username: string; color: string; ts: number }>>({})
const operations = ref<OperationLogView[]>([])
const showHistory = ref(false)
const showExport = ref(false)

const tools: { name: ToolName; label: string; icon: string }[] = [
  { name: 'select', label: '选择', icon: '🖱' },
  { name: 'pen', label: '画笔', icon: '✏️' },
  { name: 'rect', label: '矩形', icon: '▭' },
  { name: 'circle', label: '圆形', icon: '◯' },
  { name: 'line', label: '直线', icon: '／' },
  { name: 'arrow', label: '箭头', icon: '➜' },
  { name: 'text', label: '文本', icon: 'T' },
  { name: 'sticky', label: '便签', icon: '🗒' },
  { name: 'pan', label: '平移', icon: '✋' }
]

// ---------------- Setup ----------------

async function setup() {
  try {
    board.value = await whiteboardApi.get(wbId.value)
    // Resolve the current user's role in the owning space to gate editing.
    try {
      const space = await spaceApi.get(board.value.spaceId)
      role.value = space.role
    } catch {
      role.value = 'VIEWER'
    }
  } catch (e) {
    error.value = errMessage(e)
    return
  }
  await nextTick()
  if (!canvasEl.value) return

  engine = new CanvasEngine(canvasEl.value, {
    background: board.value.background,
    onObjectChanged: handleLocalObjectChange,
    onObjectRemoved: handleLocalObjectRemoved,
    onSelection: (o) => { hasSelection.value = !!o },
    onMouseMove: handleMouseMove,
    onHistoryChange: (u, r) => { canUndo.value = u; canRedo.value = r }
  })
  // Viewers can pan/zoom and inspect but never modify the canvas.
  engine.setReadOnly(!canEdit.value)
  if (!canEdit.value) {
    currentTool.value = 'pan'
    engine.setTool('pan')
  }
  resizeCanvas()
  window.addEventListener('resize', resizeCanvas)
  window.addEventListener('keydown', handleKey)

  await loadObjects()
  connectSocket()
  startCursorGc()
}

function resizeCanvas() {
  if (!engine || !canvasContainer.value) return
  const rect = canvasContainer.value.getBoundingClientRect()
  engine.resize(rect.width, rect.height)
}

async function loadObjects() {
  try {
    const objects = await whiteboardApi.listObjects(wbId.value)
    objects.forEach((o) => engine?.applyRemoteObject(o.objectUid, o.type, o.data))
  } catch (e) {
    error.value = errMessage(e)
  }
}

// ---------------- Local -> server + broadcast ----------------

let saveTimers: Record<string, number> = {}

function handleLocalObjectChange(obj: fabric.Object, _reason: 'add' | 'modify') {
  if (!engine || !canEdit.value) return
  const uid = CanvasEngine.uidOf(obj)
  const type = CanvasEngine.typeOf(obj)
  const data = engine.serialize(obj)
  // Debounce persistence per object to avoid flooding on drag.
  clearTimeout(saveTimers[uid])
  saveTimers[uid] = window.setTimeout(async () => {
    try {
      await whiteboardApi.upsertObject(wbId.value, {
        objectUid: uid, type, layerIndex: engine!.canvas.getObjects().indexOf(obj),
        data
      })
    } catch (e) { /* keep silent on transient errors */ }
  }, 250)
  // Broadcast immediately for realtime feel. Server stamps the identity.
  socket?.operation('OBJECT_UPSERT', { objectUid: uid, type, data })
}

async function handleLocalObjectRemoved(uid: string) {
  if (!canEdit.value) return
  try {
    await whiteboardApi.deleteObject(wbId.value, uid)
  } catch (e) { /* ignore */ }
  socket?.operation('OBJECT_DELETE', { objectUid: uid })
}

function handleMouseMove(x: number, y: number) {
  if (!socket || !auth.user) return
  const now = Date.now()
  if (now - cursorThrottle < 40) return
  cursorThrottle = now
  socket.cursor(x, y)
}

// ---------------- Realtime inbound ----------------

function connectSocket() {
  if (!auth.token) return
  socket = new CollabSocket(wbId.value, auth.token, handleRealtime)
  socket.connect(
    () => { socket!.join() },
    (reason) => { error.value = `实时连接失败：${reason}` }
  )
}

function handleRealtime(msg: RealtimeMessage) {
  if (msg.userId && auth.user && msg.userId === auth.user.id && msg.type === 'CURSOR') return
  switch (msg.type) {
    case 'USERS':
      onlineUsers.value = (msg.payload?.users as Presence[]) || []
      break
    case 'CURSOR':
      if (msg.userId && msg.payload) {
        remoteCursors[msg.userId] = {
          x: msg.payload.x, y: msg.payload.y,
          username: msg.username || '', color: msg.avatarColor || '#868e96', ts: Date.now()
        }
      }
      break
    case 'OBJECT_UPSERT':
      if (msg.userId !== auth.user?.id && msg.payload) {
        engine?.applyRemoteObject(msg.payload.objectUid, msg.payload.type, msg.payload.data)
      }
      break
    case 'OBJECT_DELETE':
      if (msg.userId !== auth.user?.id && msg.payload) {
        engine?.removeByUid(msg.payload.objectUid)
      }
      break
    case 'MINDMAP_UPDATE':
      if (msg.userId !== auth.user?.id) mindmapRef.value?.refreshFromRemote()
      break
  }
}

// Remove stale cursors after inactivity.
let gcTimer = 0
function startCursorGc() {
  gcTimer = window.setInterval(() => {
    const now = Date.now()
    Object.keys(remoteCursors).forEach((k) => {
      if (now - remoteCursors[+k].ts > 5000) delete remoteCursors[+k]
    })
  }, 2000)
}

// ---------------- Toolbar actions ----------------

function selectTool(t: ToolName) {
  currentTool.value = t
  engine?.setTool(t)
}
function onStroke() { engine?.setStroke(strokeColor.value) }
function onFill() { engine?.setFill(fillColor.value) }
function onWidth() { engine?.setStrokeWidth(strokeWidth.value) }
function onOpacity() { engine?.setOpacity(opacity.value) }

function undo() { engine?.undo() }
function redo() { engine?.redo() }
function del() { engine?.deleteActive() }
function bringForward() { engine?.bringForward() }
function sendBackward() { engine?.sendBackward() }
function toggleLock() { engine?.toggleLock() }
function toggleHide() { engine?.toggleHide() }
function zoomIn() { engine?.zoomIn() }
function zoomOut() { engine?.zoomOut() }
function resetView() { engine?.resetView() }

function handleKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  if (!canEdit.value) return // viewers cannot mutate via keyboard shortcuts
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo() }
  else if (e.key === 'Delete' || e.key === 'Backspace') { del() }
}

// ---------------- History ----------------

async function openHistory() {
  showHistory.value = true
  try {
    operations.value = await whiteboardApi.listOperations(wbId.value)
  } catch (e) {
    error.value = errMessage(e)
  }
}

// ---------------- Export ----------------

function doExport(kind: 'png' | 'svg' | 'pdf') {
  if (!engine || !board.value) return
  const name = board.value.title || 'whiteboard'
  if (kind === 'png') exportPng(engine.toPNG(), name)
  else if (kind === 'svg') exportSvg(engine.toSVG(), name)
  else exportPdf(engine.toPNG(), name)
  showExport.value = false
}

// ---------------- Mindmap sync passthrough ----------------

function onMindmapSync(op: string, payload: Record<string, any>) {
  socket?.operation(op, payload)
}

onMounted(setup)
onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCanvas)
  window.removeEventListener('keydown', handleKey)
  if (gcTimer) clearInterval(gcTimer)
  socket?.leave()
  socket?.disconnect()
  engine?.dispose()
})
</script>

<template>
  <div class="editor">
    <!-- Top bar -->
    <div class="topbar">
      <button class="secondary" @click="router.back()">←</button>
      <strong>{{ board?.title }}</strong>
      <div class="tabs">
        <button :class="['tab', { active: activeTab === 'canvas' }]" @click="activeTab = 'canvas'">白板</button>
        <button :class="['tab', { active: activeTab === 'mindmap' }]" @click="activeTab = 'mindmap'">思维导图</button>
      </div>
      <div class="spacer" />
      <span v-if="!canEdit" class="readonly-badge" title="你在该空间的角色为查看者，仅可浏览">只读</span>
      <!-- Online users -->
      <div class="online">
        <span v-for="u in onlineUsers" :key="u.userId" class="avatar sm" :style="{ background: u.avatarColor }"
              :title="u.username">{{ initials(u.username) }}</span>
      </div>
      <button class="secondary" @click="openHistory">历史</button>
      <button @click="showExport = true">导出</button>
    </div>

    <p v-if="error" class="error-text bar-error">{{ error }}</p>

    <!-- Canvas mode -->
    <div v-show="activeTab === 'canvas'" class="canvas-mode">
      <!-- Toolbar (editing tools hidden for VIEWER) -->
      <div v-if="canEdit" class="toolbar">
        <button v-for="t in tools" :key="t.name"
                :class="['tool', { active: currentTool === t.name }]"
                :title="t.label" @click="selectTool(t.name)">
          <span class="icon">{{ t.icon }}</span>
        </button>
        <div class="divider" />
        <label class="ctl" title="描边颜色">
          描边 <input type="color" v-model="strokeColor" @input="onStroke" />
        </label>
        <label class="ctl" title="填充颜色">
          填充 <input type="color" v-model="fillColor" @input="onFill" />
        </label>
        <label class="ctl">
          粗细 <input type="range" min="1" max="30" v-model.number="strokeWidth" @input="onWidth" />
        </label>
        <label class="ctl">
          透明 <input type="range" min="0.1" max="1" step="0.1" v-model.number="opacity" @input="onOpacity" />
        </label>
        <div class="divider" />
        <button class="secondary sm-btn" :disabled="!hasSelection" @click="bringForward" title="上移一层">⬆层</button>
        <button class="secondary sm-btn" :disabled="!hasSelection" @click="sendBackward" title="下移一层">⬇层</button>
        <button class="secondary sm-btn" :disabled="!hasSelection" @click="toggleLock" title="锁定/解锁">🔒</button>
        <button class="secondary sm-btn" :disabled="!hasSelection" @click="toggleHide" title="隐藏/显示">👁</button>
        <button class="danger sm-btn" :disabled="!hasSelection" @click="del" title="删除">🗑</button>
        <div class="divider" />
        <button class="secondary sm-btn" :disabled="!canUndo" @click="undo" title="撤销">↶</button>
        <button class="secondary sm-btn" :disabled="!canRedo" @click="redo" title="重做">↷</button>
        <div class="divider" />
        <button class="secondary sm-btn" @click="zoomOut">－</button>
        <button class="secondary sm-btn" @click="zoomIn">＋</button>
        <button class="secondary sm-btn" @click="resetView" title="重置视图">⤢</button>
      </div>

      <!-- Canvas -->
      <div ref="canvasContainer" class="canvas-container">
        <canvas ref="canvasEl"></canvas>
        <!-- Remote cursors overlay -->
        <div v-for="(c, uid) in remoteCursors" :key="uid" class="remote-cursor"
             :style="{ left: c.x + 'px', top: c.y + 'px', color: c.color }">
          <span class="cursor-dot" :style="{ background: c.color }"></span>
          <span class="cursor-label" :style="{ background: c.color }">{{ c.username }}</span>
        </div>
      </div>
    </div>

    <!-- Mindmap mode -->
    <div v-show="activeTab === 'mindmap'" class="mindmap-mode">
      <div class="mm-toolbar">
        <label>布局：
          <select v-model="mindmapLayout">
            <option value="TREE">树形</option>
            <option value="FISHBONE">鱼骨图</option>
          </select>
        </label>
        <span v-if="canEdit" class="muted">双击节点编辑文字，悬停显示操作按钮</span>
        <span v-else class="muted">查看者模式：仅可浏览思维导图</span>
      </div>
      <MindmapPanel v-if="board" ref="mindmapRef" :whiteboard-id="wbId" :layout="mindmapLayout"
                    :read-only="!canEdit" @sync="onMindmapSync" />
    </div>

    <!-- History drawer -->
    <div v-if="showHistory" class="modal-mask" @click.self="showHistory = false">
      <div class="card drawer">
        <div class="row"><h3>操作历史</h3><div class="spacer" /><button class="secondary" @click="showHistory = false">关闭</button></div>
        <ul class="hist-list">
          <li v-for="op in operations" :key="op.id">
            <span class="op-seq">#{{ op.seq }}</span>
            <span class="op-type">{{ op.opType }}</span>
            <span class="muted small">{{ formatLocal(op.createdAt) }}</span>
          </li>
        </ul>
        <p v-if="operations.length === 0" class="muted">暂无操作记录</p>
      </div>
    </div>

    <!-- Export dialog -->
    <div v-if="showExport" class="modal-mask" @click.self="showExport = false">
      <div class="card export-modal">
        <h3>导出白板</h3>
        <p class="muted">选择导出格式</p>
        <div class="row export-actions">
          <button @click="doExport('png')">PNG</button>
          <button @click="doExport('svg')">SVG</button>
          <button @click="doExport('pdf')">PDF</button>
        </div>
        <button class="secondary" @click="showExport = false">取消</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.editor { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
.topbar {
  display: flex; align-items: center; gap: 12px; padding: 10px 16px;
  background: var(--panel); border-bottom: 1px solid var(--border);
}
.tabs { display: flex; gap: 4px; margin-left: 12px; }
.tab { background: #eef0f4; color: var(--text); padding: 6px 14px; }
.tab.active { background: var(--primary); color: #fff; }
.online { display: flex; }
.online .avatar.sm { width: 26px; height: 26px; font-size: 11px; margin-left: -6px; border: 2px solid #fff; }
.readonly-badge {
  font-size: 12px; font-weight: 600; color: #b8860b;
  background: #fff3bf; border: 1px solid #ffe066; border-radius: 10px; padding: 3px 10px;
}
.bar-error { padding: 4px 16px; margin: 0; }

.canvas-mode, .mindmap-mode { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.toolbar {
  display: flex; align-items: center; gap: 6px; padding: 8px 12px; flex-wrap: wrap;
  background: #fbfbfc; border-bottom: 1px solid var(--border);
}
.tool {
  background: #fff; border: 1px solid var(--border); color: var(--text);
  width: 38px; height: 34px; padding: 0; font-size: 16px;
}
.tool.active { background: var(--primary); color: #fff; border-color: var(--primary); }
.sm-btn { padding: 6px 10px; font-size: 13px; }
.divider { width: 1px; height: 26px; background: var(--border); margin: 0 4px; }
.ctl { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
.ctl input[type="color"] { width: 34px; height: 28px; padding: 0; border: none; }
.ctl input[type="range"] { width: 80px; }

.canvas-container { flex: 1; position: relative; overflow: hidden; background: #eceef1; }
.remote-cursor { position: absolute; pointer-events: none; transform: translate(-2px, -2px); z-index: 10; }
.cursor-dot { display: block; width: 10px; height: 10px; border-radius: 50%; }
.cursor-label {
  position: absolute; left: 12px; top: 0; color: #fff; font-size: 11px;
  padding: 1px 6px; border-radius: 8px; white-space: nowrap;
}

.mm-toolbar { padding: 10px 16px; display: flex; align-items: center; gap: 16px; border-bottom: 1px solid var(--border); background: #fbfbfc; }
.mm-toolbar select { width: auto; display: inline-block; }

.modal-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; z-index: 50; }
.drawer { width: 380px; max-height: 70vh; overflow: auto; padding: 20px; }
.hist-list { list-style: none; padding: 0; margin: 12px 0 0; }
.hist-list li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border); }
.op-seq { font-family: monospace; color: var(--muted); }
.op-type { font-weight: 600; }
.small { font-size: 12px; }
.export-modal { width: 320px; padding: 24px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
.export-actions { justify-content: center; }
</style>
