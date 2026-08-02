<script setup lang="ts">
import { computed } from 'vue'
import { useCanvasStore } from '@/stores/canvas'
import type { ToolType } from '@/types'

const canvasStore = useCanvasStore()

const tools: { type: ToolType; label: string; icon: string }[] = [
  { type: 'select', label: '选择', icon: '↖' },
  { type: 'pen', label: '画笔', icon: '✎' },
  { type: 'rect', label: '矩形', icon: '▭' },
  { type: 'circle', label: '圆形', icon: '◯' },
  { type: 'arrow', label: '箭头', icon: '➜' },
  { type: 'line', label: '直线', icon: '╱' },
  { type: 'text', label: '文本', icon: 'T' },
  { type: 'sticky', label: '便签', icon: '▤' },
  { type: 'mindmap', label: '思维导图', icon: '❖' }
]

const presetColors = [
  '#1f2937', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff'
]

const stickyColors = [
  '#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#e9d5ff'
]

const currentTool = computed(() => canvasStore.currentTool)
const zoomPercent = computed(() => Math.round(canvasStore.zoom * 100))

function selectTool(tool: ToolType): void {
  canvasStore.setTool(tool)
}

function handleUndo(): void {
  canvasStore.undo()
}

function handleRedo(): void {
  canvasStore.redo()
}

function handleZoomIn(): void {
  canvasStore.zoomIn()
}

function handleZoomOut(): void {
  canvasStore.zoomOut()
}

function handleZoomReset(): void {
  canvasStore.resetZoom()
}

function saveNow(): void {
  canvasStore.requestSave()
}
</script>

<template>
  <div class="toolbar">
    <div class="tool-group">
      <button
        v-for="tool in tools"
        :key="tool.type"
        class="tool-btn"
        :class="{ active: currentTool === tool.type }"
        :title="tool.label"
        @click="selectTool(tool.type)"
      >
        <span class="tool-icon">{{ tool.icon }}</span>
        <span class="tool-label">{{ tool.label }}</span>
      </button>
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group">
      <div class="color-picker-wrapper">
        <label class="tool-label">描边</label>
        <input
          type="color"
          :value="canvasStore.drawingSettings.color"
          class="color-input"
          @input="canvasStore.setColor(($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="color-preset">
        <button
          v-for="color in presetColors"
          :key="color"
          class="color-swatch"
          :style="{ backgroundColor: color }"
          @click="canvasStore.setColor(color)"
        ></button>
      </div>
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group" v-if="currentTool === 'sticky'">
      <label class="tool-label">便签色</label>
      <div class="color-preset">
        <button
          v-for="color in stickyColors"
          :key="color"
          class="color-swatch"
          :style="{ backgroundColor: color }"
          @click="canvasStore.setFillColor(color)"
        ></button>
      </div>
    </div>

    <div class="tool-group">
      <label class="tool-label">粗细 {{ canvasStore.drawingSettings.strokeWidth }}px</label>
      <input
        type="range"
        min="1"
        max="30"
        :value="canvasStore.drawingSettings.strokeWidth"
        class="slider"
        @input="canvasStore.setStrokeWidth(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group">
      <label class="tool-label">透明度 {{ Math.round(canvasStore.drawingSettings.opacity * 100) }}%</label>
      <input
        type="range"
        min="0.1"
        max="1"
        step="0.05"
        :value="canvasStore.drawingSettings.opacity"
        class="slider"
        @input="canvasStore.setOpacity(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group">
      <button class="tool-btn icon-only" title="撤销 (Ctrl+Z)" :disabled="!canvasStore.canUndo" @click="handleUndo">
        ↶
      </button>
      <button class="tool-btn icon-only" title="重做 (Ctrl+Y)" :disabled="!canvasStore.canRedo" @click="handleRedo">
        ↷
      </button>
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group zoom-group">
      <button class="tool-btn icon-only" title="缩小" @click="handleZoomOut">−</button>
      <span class="zoom-value" @click="handleZoomReset">{{ zoomPercent }}%</span>
      <button class="tool-btn icon-only" title="放大" @click="handleZoomIn">+</button>
    </div>

    <div class="tool-divider"></div>

    <div class="tool-group">
      <button class="tool-btn" title="保存" @click="saveNow">💾 保存</button>
    </div>
  </div>
</template>
