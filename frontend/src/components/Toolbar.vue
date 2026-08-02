<script setup lang="ts">
import type { Tool } from '@/composables/useWhiteboardCanvas'

const props = defineProps<{
  currentTool: Tool
  settings: {
    stroke: string
    fill: string
    strokeWidth: number
    opacity: number
    fontSize: number
    stickyColor: string
  }
  zoom: number
}>()

const emit = defineEmits<{
  (e: 'set-tool', tool: Tool): void
  (e: 'set-settings', patch: Record<string, any>): void
  (e: 'undo'): void
  (e: 'redo'): void
  (e: 'delete'): void
  (e: 'zoom', value: number): void
  (e: 'reset-view'): void
  (e: 'export', format: 'png' | 'svg' | 'pdf'): void
}>()

const tools: { id: Tool; label: string; icon: string }[] = [
  { id: 'select', label: 'Select', icon: '↖' },
  { id: 'pan', label: 'Pan', icon: '✋' },
  { id: 'pen', label: 'Pen', icon: '✏️' },
  { id: 'rect', label: 'Rectangle', icon: '▭' },
  { id: 'circle', label: 'Circle', icon: '○' },
  { id: 'line', label: 'Line', icon: '╱' },
  { id: 'arrow', label: 'Arrow', icon: '➜' },
  { id: 'text', label: 'Text', icon: 'T' },
  { id: 'sticky', label: 'Sticky note', icon: '📝' },
  { id: 'mindmap', label: 'Mind map', icon: '🧠' }
]

const stickyColors = ['#fde68a', '#fca5a5', '#a7f3d0', '#bfdbfe', '#ddd6fe', '#fdba74']
</script>

<template>
  <div class="toolbar">
    <div class="tool-group">
      <button
        v-for="t in tools"
        :key="t.id"
        class="tool"
        :class="{ active: currentTool === t.id }"
        :title="t.label"
        @click="emit('set-tool', t.id)"
      >
        <span class="icon">{{ t.icon }}</span>
        <span class="label">{{ t.label }}</span>
      </button>
    </div>

    <div class="divider"></div>

    <div class="tool-group settings">
      <label title="Stroke color">
        <span>Stroke</span>
        <input type="color" :value="settings.stroke"
               @input="emit('set-settings', { stroke: ($event.target as HTMLInputElement).value })" />
      </label>
      <label title="Fill color">
        <span>Fill</span>
        <input type="color" :value="settings.fill === 'transparent' ? '#ffffff' : settings.fill"
               @input="emit('set-settings', { fill: ($event.target as HTMLInputElement).value })" />
      </label>
      <label title="No fill">
        <input type="checkbox" :checked="settings.fill === 'transparent'"
               @change="emit('set-settings', { fill: ($event.target as HTMLInputElement).checked ? 'transparent' : '#ffffff' })" />
        <span>None</span>
      </label>
      <label title="Stroke width">
        <span>Width</span>
        <input type="range" min="1" max="30" :value="settings.strokeWidth"
               @input="emit('set-settings', { strokeWidth: Number(($event.target as HTMLInputElement).value) })" />
      </label>
      <label title="Opacity">
        <span>Opacity</span>
        <input type="range" min="0.1" max="1" step="0.05" :value="settings.opacity"
               @input="emit('set-settings', { opacity: Number(($event.target as HTMLInputElement).value) })" />
      </label>
      <label title="Font size" v-if="currentTool === 'text'">
        <span>Font</span>
        <input type="number" min="8" max="120" :value="settings.fontSize"
               @input="emit('set-settings', { fontSize: Number(($event.target as HTMLInputElement).value) })" />
      </label>
      <div v-if="currentTool === 'sticky'" class="sticky-colors">
        <span>Note color</span>
        <button v-for="c in stickyColors" :key="c" class="color-swatch"
                :style="{ background: c, outline: settings.stickyColor === c ? '2px solid #111' : 'none' }"
                @click="emit('set-settings', { stickyColor: c })"></button>
      </div>
    </div>

    <div class="divider"></div>

    <div class="tool-group">
      <button class="tool icon-only" title="Undo (Ctrl+Z)" @click="emit('undo')">↶</button>
      <button class="tool icon-only" title="Redo (Ctrl+Y)" @click="emit('redo')">↷</button>
      <button class="tool icon-only danger" title="Delete selected" @click="emit('delete')">🗑</button>
    </div>

    <div class="divider"></div>

    <div class="tool-group zoom">
      <button class="tool icon-only" @click="emit('zoom', Math.max(0.2, zoom - 0.1))">−</button>
      <span class="zoom-value">{{ Math.round(zoom * 100) }}%</span>
      <button class="tool icon-only" @click="emit('zoom', Math.min(4, zoom + 0.1))">+</button>
      <button class="tool" @click="emit('reset-view')">Fit</button>
    </div>

    <div class="spacer"></div>

    <div class="tool-group export">
      <button class="tool" @click="emit('export', 'png')">PNG</button>
      <button class="tool" @click="emit('export', 'svg')">SVG</button>
      <button class="tool" @click="emit('export', 'pdf')">PDF</button>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.tool-group { display: flex; align-items: center; gap: 4px; }
.tool {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1px solid transparent;
  background: transparent;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text);
}
.tool:hover { background: #f3f4f6; }
.tool.active { background: #eef2ff; color: var(--primary); border-color: #c7d2fe; }
.tool.icon-only { padding: 6px 10px; font-size: 16px; }
.tool.danger { color: var(--danger); }
.icon { font-size: 15px; }
.label { font-size: 12px; }
.divider { width: 1px; height: 28px; background: var(--border); }

.settings { gap: 12px; flex-wrap: wrap; }
.settings label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
.settings input[type="color"] { width: 28px; height: 28px; border: 1px solid var(--border); border-radius: 4px; padding: 0; cursor: pointer; }
.settings input[type="range"] { width: 90px; }
.settings input[type="number"] { width: 56px; padding: 4px; border: 1px solid var(--border); border-radius: 4px; }

.sticky-colors { display: flex; align-items: center; gap: 6px; }
.color-swatch { width: 22px; height: 22px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.1); cursor: pointer; }

.zoom-value { font-size: 12px; min-width: 44px; text-align: center; color: var(--muted); }
.spacer { flex: 1; }
</style>
