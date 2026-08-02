<script setup lang="ts">
import { computed } from 'vue'
import { useBoardStore } from '../../stores/board'

const store = useBoardStore()

/** 场景坐标 → 屏幕坐标（依赖 viewportVersion 以便平移/缩放后重算） */
const list = computed(() => {
  void store.viewportVersion
  const canvas = store.canvas
  if (!canvas) return []
  const vpt = canvas.viewportTransform
  return Object.entries(store.cursors).map(([name, c]) => ({
    name,
    color: c.color,
    stale: c.stale,
    x: c.x * vpt[0] + vpt[4],
    y: c.y * vpt[3] + vpt[5],
  }))
})
</script>

<template>
  <div class="cursors-overlay">
    <div
      v-for="c in list"
      :key="c.name"
      class="remote-cursor"
      :class="{ stale: c.stale }"
      :style="{ left: `${c.x}px`, top: `${c.y}px` }"
    >
      <i class="cursor-dot" :style="{ background: c.color }"></i>
      <span class="cursor-name" :style="{ background: c.color }">{{ c.name }}</span>
    </div>
  </div>
</template>

<style scoped>
.cursors-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 15;
}

.remote-cursor {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 4px;
  transform: translate(-2px, -2px);
  transition: opacity 0.6s;
}

.remote-cursor.stale {
  opacity: 0;
}

.cursor-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.25);
}

.cursor-name {
  color: #fff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
</style>
