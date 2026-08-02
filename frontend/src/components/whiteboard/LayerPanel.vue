<script setup lang="ts">
import { useCanvasStore } from '@/stores/canvas'

const canvasStore = useCanvasStore()

function getTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    rect: '▭',
    circle: '◯',
    path: '✎',
    line: '╱',
    textbox: 'T',
    group: '▤',
    'i-text': 'T'
  }
  return icons[type] || '◇'
}
</script>

<template>
  <div class="panel layer-panel">
    <h3 class="panel-title">图层</h3>
    <div v-if="canvasStore.layers.length === 0" class="panel-empty">
      暂无图层
    </div>
    <div v-else class="layer-list">
      <div
        v-for="(layer, index) in [...canvasStore.layers].reverse()"
        :key="layer.id"
        class="layer-item"
      >
        <span class="layer-icon">{{ getTypeIcon(layer.type) }}</span>
        <span class="layer-name">{{ layer.name }} #{{ canvasStore.layers.length - index }}</span>
        <div class="layer-actions">
          <button
            class="icon-btn small"
            :title="layer.visible ? '隐藏' : '显示'"
            @click="canvasStore.updateLayer(layer.id, { visible: !layer.visible })"
          >
            {{ layer.visible ? '👁' : '🚫' }}
          </button>
          <button
            class="icon-btn small"
            :title="layer.locked ? '解锁' : '锁定'"
            @click="canvasStore.updateLayer(layer.id, { locked: !layer.locked })"
          >
            {{ layer.locked ? '🔒' : '🔓' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
