<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { http } from '../api/http'
import type { ApiError } from '../api/http'
import { useAuthStore } from '../stores/auth'
import { useBoardStore } from '../stores/board'
import type { Whiteboard } from '../types'
import { runtime } from '../board/runtime'
import {
  destroyBoard,
  initBoard,
  redo,
  refreshLayers,
  resetZoom,
  undo,
  zoomBy,
} from '../board/boardCanvas'
import { loadMindmap } from '../board/mindmap'
import { refreshOperations, reloadObjects, setupCollab, teardownCollab } from '../board/collab'
import { flushPersistence } from '../board/persistence'
import Toolbar from '../components/board/Toolbar.vue'
import LayersPanel from '../components/board/LayersPanel.vue'
import HistoryPanel from '../components/board/HistoryPanel.vue'
import PresenceBar from '../components/board/PresenceBar.vue'
import CursorsOverlay from '../components/board/CursorsOverlay.vue'
import ExportMenu from '../components/board/ExportMenu.vue'
import NoteModal from '../components/board/NoteModal.vue'
import NodeModal from '../components/board/NodeModal.vue'

const route = useRoute()
const router = useRouter()
const store = useBoardStore()
const auth = useAuthStore()

const wrapEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const spaceId = ref<number | null>(null)
const loadError = ref('')

onMounted(async () => {
  const id = String(route.params.id)
  store.resetTransient()
  store.boardId = id
  store.loading = true
  try {
    if (!auth.currentUser && auth.token) {
      try {
        await auth.fetchMe()
      } catch {
        /* ignore */
      }
    }
    const wb = await http.get<Whiteboard>(`/whiteboards/${id}`)
    store.title = wb.title
    spaceId.value = wb.spaceId

    initBoard(canvasEl.value as HTMLCanvasElement, wrapEl.value as HTMLElement)

    runtime.loading = true
    try {
      await reloadObjects(id)
      await loadMindmap()
    } finally {
      runtime.loading = false
    }
    refreshLayers()
    setupCollab(id)
    await refreshOperations()
  } catch (e) {
    loadError.value = (e as ApiError).message || '加载白板失败'
  } finally {
    store.loading = false
  }
})

onUnmounted(() => {
  teardownCollab()
  flushPersistence()
  destroyBoard()
})

function back() {
  router.push(spaceId.value ? `/spaces/${spaceId.value}` : '/spaces')
}
</script>

<template>
  <div class="board-page">
    <header class="board-header">
      <button class="hdr-btn" @click="back">← 返回</button>
      <span class="board-title" :title="store.title">{{ store.title }}</span>

      <div class="zoom-controls">
        <button class="hdr-btn" @click="zoomBy(1 / 1.2)">−</button>
        <span class="zoom-label" title="点击重置缩放" @click="resetZoom">
          {{ Math.round(store.zoom * 100) }}%
        </span>
        <button class="hdr-btn" @click="zoomBy(1.2)">＋</button>
      </div>

      <button class="hdr-btn" :disabled="!store.canUndo" title="Ctrl+Z" @click="undo">撤销</button>
      <button class="hdr-btn" :disabled="!store.canRedo" title="Ctrl+Y" @click="redo">重做</button>

      <ExportMenu />

      <button
        class="hdr-btn"
        :class="{ active: store.showLayers }"
        @click="store.showLayers = !store.showLayers"
      >
        图层
      </button>
      <button
        class="hdr-btn"
        :class="{ active: store.showHistory }"
        @click="store.showHistory = !store.showHistory"
      >
        历史
      </button>
    </header>

    <div class="board-main">
      <Toolbar />
      <div ref="wrapEl" class="canvas-wrap">
        <canvas ref="canvasEl"></canvas>
        <CursorsOverlay />
        <PresenceBar />
        <div v-if="store.loading" class="loading-mask">
          {{ loadError || '加载中…' }}
        </div>
        <div v-else-if="loadError" class="loading-mask">{{ loadError }}</div>
      </div>
      <LayersPanel />
      <HistoryPanel />
    </div>

    <NoteModal />
    <NodeModal />
  </div>
</template>

<style scoped>
.board-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.board-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.board-title {
  font-weight: 600;
  font-size: 15px;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-right: 8px;
}

.hdr-btn {
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  font-size: 13px;
}

.hdr-btn:hover:not(:disabled) {
  background: #f1f5f9;
}

.hdr-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.hdr-btn.active {
  background: #dbeafe;
  border-color: #bfdbfe;
  color: #1d4ed8;
}

.zoom-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.zoom-label {
  min-width: 48px;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
  user-select: none;
}

.board-main {
  flex: 1;
  display: flex;
  min-height: 0;
}

.canvas-wrap {
  flex: 1;
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: #eef2f7;
}

.canvas-wrap canvas {
  display: block;
}

.loading-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.75);
  color: var(--text-secondary);
  font-size: 14px;
  z-index: 30;
}
</style>
