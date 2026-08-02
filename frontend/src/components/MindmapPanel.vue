<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { whiteboardApi } from '@/api'
import type { MindmapNodeView, MindmapNodeRequest } from '@/types'
import { errMessage } from '@/utils/format'

const props = defineProps<{ whiteboardId: number; layout: 'TREE' | 'FISHBONE'; readOnly?: boolean }>()
const emit = defineEmits<{ (e: 'sync', op: string, payload: Record<string, any>): void }>()

const nodes = ref<MindmapNodeView[]>([])
const error = ref('')
const editingUid = ref<string | null>(null)
const editText = ref('')

const NODE_W = 140
const NODE_H = 40
const H_GAP = 60
const V_GAP = 20

interface Positioned extends MindmapNodeView {
  x: number
  y: number
  children: Positioned[]
}

function uid() {
  return `node_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

async function load() {
  try {
    nodes.value = await whiteboardApi.listNodes(props.whiteboardId)
    // Only editors seed the initial root node; viewers just render what exists.
    if (nodes.value.length === 0 && !props.readOnly) {
      await upsert({ nodeUid: uid(), parentUid: null, text: '中心主题', layout: props.layout, orderIndex: 0 })
    }
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function upsert(req: MindmapNodeRequest) {
  const saved = await whiteboardApi.upsertNode(props.whiteboardId, req)
  const idx = nodes.value.findIndex((n) => n.nodeUid === saved.nodeUid)
  if (idx >= 0) nodes.value[idx] = saved
  else nodes.value.push(saved)
  emit('sync', 'MINDMAP_UPDATE', { nodeUid: saved.nodeUid })
  return saved
}

/** Public: apply a node update pushed from another client. */
async function refreshFromRemote() {
  try {
    nodes.value = await whiteboardApi.listNodes(props.whiteboardId)
  } catch { /* ignore */ }
}
defineExpose({ refreshFromRemote })

const roots = computed<Positioned[]>(() => {
  const map = new Map<string, Positioned>()
  nodes.value.forEach((n) => map.set(n.nodeUid, { ...n, x: 0, y: 0, children: [] }))
  const rootList: Positioned[] = []
  map.forEach((n) => {
    if (n.parentUid && map.has(n.parentUid)) {
      map.get(n.parentUid)!.children.push(n)
    } else {
      rootList.push(n)
    }
  })
  map.forEach((n) => n.children.sort((a, b) => a.orderIndex - b.orderIndex))
  // Layout: assign coordinates via simple tree walk.
  let cursorY = 0
  const place = (node: Positioned, depth: number) => {
    node.x = depth * (NODE_W + H_GAP) + 20
    if (node.collapsed || node.children.length === 0) {
      node.y = cursorY * (NODE_H + V_GAP) + 20
      cursorY++
    } else {
      const startY = cursorY
      node.children.forEach((c) => place(c, depth + 1))
      const first = node.children[0].y
      const last = node.children[node.children.length - 1].y
      node.y = (first + last) / 2
    }
  }
  rootList.forEach((r) => place(r, 0))
  return rootList
})

const flatNodes = computed<Positioned[]>(() => {
  const out: Positioned[] = []
  const walk = (n: Positioned) => {
    out.push(n)
    if (!n.collapsed) n.children.forEach(walk)
  }
  roots.value.forEach(walk)
  return out
})

interface Edge { x1: number; y1: number; x2: number; y2: number }
const edges = computed<Edge[]>(() => {
  const out: Edge[] = []
  const walk = (n: Positioned) => {
    if (n.collapsed) return
    n.children.forEach((c) => {
      out.push({ x1: n.x + NODE_W, y1: n.y + NODE_H / 2, x2: c.x, y2: c.y + NODE_H / 2 })
      walk(c)
    })
  }
  roots.value.forEach(walk)
  return out
})

const canvasSize = computed(() => {
  let maxX = 400, maxY = 300
  flatNodes.value.forEach((n) => {
    maxX = Math.max(maxX, n.x + NODE_W + 40)
    maxY = Math.max(maxY, n.y + NODE_H + 40)
  })
  return { w: maxX, h: maxY }
})

async function addChild(parent: Positioned) {
  const siblings = nodes.value.filter((n) => n.parentUid === parent.nodeUid)
  await upsert({
    nodeUid: uid(), parentUid: parent.nodeUid, text: '新节点',
    layout: props.layout, orderIndex: siblings.length
  })
}

async function addSibling(node: Positioned) {
  if (!node.parentUid) { await addChild(node); return }
  const siblings = nodes.value.filter((n) => n.parentUid === node.parentUid)
  await upsert({
    nodeUid: uid(), parentUid: node.parentUid, text: '新节点',
    layout: props.layout, orderIndex: siblings.length
  })
}

async function toggleCollapse(node: Positioned) {
  await upsert({ nodeUid: node.nodeUid, parentUid: node.parentUid, text: node.text,
    collapsed: !node.collapsed, layout: props.layout, orderIndex: node.orderIndex, style: node.style })
}

function startEdit(node: Positioned) {
  editingUid.value = node.nodeUid
  editText.value = node.text
}

async function commitEdit(node: Positioned) {
  if (editingUid.value !== node.nodeUid) return
  const text = editText.value.trim() || node.text
  editingUid.value = null
  await upsert({ nodeUid: node.nodeUid, parentUid: node.parentUid, text,
    collapsed: node.collapsed, layout: props.layout, orderIndex: node.orderIndex, style: node.style })
}

async function removeNode(node: Positioned) {
  if (!node.parentUid) { alert('根节点不可删除'); return }
  if (!confirm(`删除节点「${node.text}」及其子节点？`)) return
  try {
    await whiteboardApi.deleteNode(props.whiteboardId, node.nodeUid)
    await refreshFromRemote()
    emit('sync', 'MINDMAP_UPDATE', { nodeUid: node.nodeUid, deleted: true })
  } catch (e) {
    error.value = errMessage(e)
  }
}

watch(() => props.layout, () => { /* layout affects rendering only */ })
onMounted(load)
</script>

<template>
  <div class="mindmap-wrap">
    <p v-if="error" class="error-text">{{ error }}</p>
    <div class="scroll-area">
      <svg :width="canvasSize.w" :height="canvasSize.h" class="mm-svg">
        <path
          v-for="(e, i) in edges" :key="'e' + i"
          :d="`M ${e.x1} ${e.y1} C ${(e.x1 + e.x2) / 2} ${e.y1}, ${(e.x1 + e.x2) / 2} ${e.y2}, ${e.x2} ${e.y2}`"
          fill="none" stroke="#adb5bd" stroke-width="2" />
      </svg>
      <div
        v-for="n in flatNodes" :key="n.nodeUid" class="mm-node"
        :class="{ root: !n.parentUid }"
        :style="{ left: n.x + 'px', top: n.y + 'px', width: NODE_W + 'px', height: NODE_H + 'px',
                  background: (n.style && n.style.color) || (!n.parentUid ? '#4c6ef5' : '#fff'),
                  color: !n.parentUid ? '#fff' : '#1f2530' }">
        <span v-if="n.children.length && !readOnly" class="collapse-btn" @click="toggleCollapse(n)">
          {{ n.collapsed ? '+' : '−' }}
        </span>
        <input v-if="editingUid === n.nodeUid" v-model="editText" class="mm-edit"
               @blur="commitEdit(n)" @keyup.enter="commitEdit(n)" />
        <span v-else class="mm-text" @dblclick="!readOnly && startEdit(n)">{{ n.text }}</span>
        <div v-if="!readOnly" class="mm-actions">
          <button class="mini" title="添加子节点" @click="addChild(n)">＋子</button>
          <button class="mini" title="添加兄弟节点" @click="addSibling(n)">＋兄</button>
          <button v-if="n.parentUid" class="mini danger" title="删除" @click="removeNode(n)">✕</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mindmap-wrap { height: 100%; display: flex; flex-direction: column; }
.scroll-area { position: relative; flex: 1; overflow: auto; background: #fafbfc; }
.mm-svg { position: absolute; top: 0; left: 0; pointer-events: none; }
.mm-node {
  position: absolute; border: 1px solid var(--border); border-radius: 8px;
  box-shadow: var(--shadow); display: flex; align-items: center; padding: 0 10px;
  font-size: 14px;
}
.mm-node.root { font-weight: 600; }
.mm-text { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: text; }
.mm-edit { width: 100%; padding: 2px 4px; }
.collapse-btn {
  position: absolute; right: -12px; top: 50%; transform: translateY(-50%);
  width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 1px solid var(--border);
  display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 14px; z-index: 2;
}
.mm-actions {
  position: absolute; top: -22px; left: 0; display: none; gap: 4px;
}
.mm-node:hover .mm-actions { display: flex; }
.mini { padding: 2px 6px; font-size: 11px; background: #495057; }
.mini.danger { background: var(--danger); }
</style>
