<script setup lang="ts">
import { computed } from 'vue'
import { useCollaborationStore } from '@/stores/collaboration'
import { useCanvasStore } from '@/stores/canvas'

const collaborationStore = useCollaborationStore()
const canvasStore = useCanvasStore()

// 将远程光标列表转换为数组
const remoteCursors = computed(() => Array.from(collaborationStore.cursors.values()))

// 将画布坐标转换为屏幕坐标（考虑缩放和平移）
function getCursorStyle(cursor: { x: number; y: number }): Record<string, string> {
  const zoom = canvasStore.zoom
  return {
    left: `${cursor.x * zoom}px`,
    top: `${cursor.y * zoom}px`
  }
}
</script>

<template>
  <div class="cursor-overlay">
    <div
      v-for="cursor in remoteCursors"
      :key="cursor.userId"
      class="remote-cursor"
      :style="getCursorStyle(cursor)"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" :style="{ color: cursor.color }">
        <path
          d="M0 0 L0 16 L4 12 L7 18 L9 17 L6 11 L12 11 Z"
          fill="currentColor"
          stroke="white"
          stroke-width="1"
        />
      </svg>
      <span class="cursor-label" :style="{ backgroundColor: cursor.color }">
        {{ cursor.username }}
      </span>
    </div>
  </div>
</template>
