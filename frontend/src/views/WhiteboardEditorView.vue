<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWhiteboardStore } from '@/stores/whiteboard'
import { useCanvasStore } from '@/stores/canvas'
import { useCollaborationStore } from '@/stores/collaboration'
import { useAuthStore } from '@/stores/auth'
import Toolbar from '@/components/whiteboard/Toolbar.vue'
import CanvasBoard from '@/components/whiteboard/CanvasBoard.vue'
import LayerPanel from '@/components/whiteboard/LayerPanel.vue'
import MindmapPanel from '@/components/whiteboard/MindmapPanel.vue'
import CollaboratorsPanel from '@/components/whiteboard/CollaboratorsPanel.vue'
import OperationHistory from '@/components/whiteboard/OperationHistory.vue'
import CursorOverlay from '@/components/whiteboard/CursorOverlay.vue'
import ExportMenu from '@/components/whiteboard/ExportMenu.vue'

const router = useRouter()
const route = useRoute()
const whiteboardStore = useWhiteboardStore()
const canvasStore = useCanvasStore()
const collaborationStore = useCollaborationStore()
const authStore = useAuthStore()

const whiteboardId = Number(route.params.id)
const canvasBoardRef = ref<InstanceType<typeof CanvasBoard> | null>(null)
const showLayers = ref(true)
const showMindmap = ref(false)
const showHistory = ref(false)
const showExport = ref(false)
const loadError = ref('')

const whiteboardTitle = computed(() => whiteboardStore.currentWhiteboard?.title || '白板')

onMounted(async () => {
  loadError.value = ''
  try {
    await whiteboardStore.fetchWhiteboard(whiteboardId)
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string } } }
    loadError.value = err.response?.data?.message || '加载白板失败'
    return
  }
  collaborationStore.fetchOperationHistory(whiteboardId).catch(() => {})
  if (authStore.token && authStore.user) {
    collaborationStore.connect(
      whiteboardId,
      authStore.token,
      authStore.user.id
    )
  }
})

onUnmounted(() => {
  collaborationStore.disconnect()
  canvasStore.resetCanvas()
  whiteboardStore.resetCurrentWhiteboard()
})

function goBack(): void {
  const spaceId = whiteboardStore.currentWhiteboard?.spaceId
  if (spaceId) {
    router.push(`/spaces/${spaceId}`)
  } else {
    router.push('/')
  }
}

function handleExportPng(): void {
  canvasBoardRef.value?.exportPng()
  showExport.value = false
}

function handleExportSvg(): void {
  canvasBoardRef.value?.exportSvg()
  showExport.value = false
}

function handleExportPdf(): void {
  canvasBoardRef.value?.exportPdf()
  showExport.value = false
}
</script>

<template>
  <div class="editor-layout">
    <header class="editor-top-bar">
      <div class="editor-top-left">
        <button class="btn btn-ghost" @click="goBack">← 返回</button>
        <h1 class="editor-title">{{ whiteboardTitle }}</h1>
        <span v-if="collaborationStore.connected" class="connection-status connected">● 已连接</span>
        <span v-else class="connection-status disconnected">● 未连接</span>
      </div>
      <div class="editor-top-right">
        <button class="btn btn-ghost" @click="showHistory = !showHistory">
          历史
        </button>
        <button class="btn btn-ghost" @click="showLayers = !showLayers">
          图层
        </button>
        <button class="btn btn-ghost" @click="showMindmap = !showMindmap">
          思维导图
        </button>
        <div class="export-wrapper">
          <button class="btn btn-primary" @click="showExport = !showExport">导出 ▾</button>
          <ExportMenu
            v-if="showExport"
            @export-png="handleExportPng"
            @export-svg="handleExportSvg"
            @export-pdf="handleExportPdf"
            @close="showExport = false"
          />
        </div>
      </div>
    </header>

    <div v-if="loadError" class="error-banner">{{ loadError }}</div>

    <div class="editor-body">
      <Toolbar />

      <div class="canvas-area">
        <CanvasBoard ref="canvasBoardRef" />
        <CursorOverlay />
      </div>

      <aside class="editor-sidebar">
        <CollaboratorsPanel />
        <LayerPanel v-if="showLayers" />
        <MindmapPanel v-if="showMindmap" />
        <OperationHistory v-if="showHistory" />
      </aside>
    </div>
  </div>
</template>
