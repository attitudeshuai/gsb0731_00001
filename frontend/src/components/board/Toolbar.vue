<script setup lang="ts">
import { useBoardStore } from '../../stores/board'
import type { ToolName } from '../../stores/board'
import { setTool, setupBrush } from '../../board/boardCanvas'
import {
  addChildNode,
  addSiblingNode,
  deleteMindmapNode,
  ensureRootNode,
  layoutFishbone,
  layoutTree,
} from '../../board/mindmap'
import { NOTE_COLORS } from '../../board/notes'

const store = useBoardStore()

const tools: { key: ToolName; label: string }[] = [
  { key: 'select', label: '选择' },
  { key: 'pan', label: '平移' },
  { key: 'brush', label: '画笔' },
  { key: 'rect', label: '矩形' },
  { key: 'ellipse', label: '圆形' },
  { key: 'arrow', label: '箭头' },
  { key: 'line', label: '直线' },
  { key: 'text', label: '文本' },
  { key: 'note', label: '便签' },
]

function brushChanged() {
  if (store.activeTool === 'brush') setupBrush()
}

function pickNoteColor(key: string) {
  store.noteColor = key
}
</script>

<template>
  <aside class="toolbar">
    <button
      v-for="t in tools"
      :key="t.key"
      class="tool-btn"
      :class="{ active: store.activeTool === t.key }"
      @click="setTool(t.key)"
    >
      {{ t.label }}
    </button>

    <div class="divider"></div>

    <div class="tool-section">
      <label class="row">
        <span>颜色</span>
        <input type="color" v-model="store.brushColor" @input="brushChanged" />
      </label>
      <template v-if="store.activeTool === 'brush'">
        <label class="row col">
          <span>粗细 {{ store.brushWidth }}</span>
          <input
            type="range"
            min="1"
            max="30"
            v-model.number="store.brushWidth"
            @input="brushChanged"
          />
        </label>
        <label class="row col">
          <span>透明度 {{ Math.round(store.brushOpacity * 100) }}%</span>
          <input
            type="range"
            min="0.05"
            max="1"
            step="0.05"
            v-model.number="store.brushOpacity"
            @input="brushChanged"
          />
        </label>
      </template>
      <div v-if="store.activeTool === 'note'" class="note-colors">
        <span
          v-for="(c, key) in NOTE_COLORS"
          :key="key"
          class="swatch"
          :class="{ active: store.noteColor === key }"
          :style="{ background: c.bg, borderColor: c.border }"
          :title="c.name"
          @click="pickNoteColor(String(key))"
        ></span>
      </div>
    </div>

    <div class="divider"></div>

    <div class="tool-section">
      <div class="section-title">思维导图</div>
      <button class="mini-btn" :disabled="store.hasRootNode" @click="ensureRootNode">
        新建中心节点
      </button>
      <button
        class="mini-btn"
        :disabled="!store.selectedNodeUid"
        @click="addChildNode(store.selectedNodeUid)"
      >
        子节点 (Tab)
      </button>
      <button
        class="mini-btn"
        :disabled="!store.selectedNodeUid"
        @click="addSiblingNode(store.selectedNodeUid)"
      >
        兄弟节点 (Enter)
      </button>
      <button
        class="mini-btn"
        :disabled="!store.selectedNodeUid"
        @click="deleteMindmapNode(store.selectedNodeUid)"
      >
        删除节点
      </button>
      <button class="mini-btn" :disabled="!store.hasRootNode" @click="layoutTree">树形布局</button>
      <button class="mini-btn" :disabled="!store.hasRootNode" @click="layoutFishbone">
        鱼骨布局
      </button>
    </div>
  </aside>
</template>

<style scoped>
.toolbar {
  width: 108px;
  flex-shrink: 0;
  background: #fff;
  border-right: 1px solid var(--border);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
}

.tool-btn {
  padding: 7px 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font-size: 13px;
  text-align: center;
}

.tool-btn:hover {
  background: #f1f5f9;
}

.tool-btn.active {
  background: #dbeafe;
  color: #1d4ed8;
  border-color: #bfdbfe;
}

.divider {
  height: 1px;
  background: var(--border);
  margin: 6px 0;
}

.tool-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.row {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: space-between;
}

.row.col {
  flex-direction: column;
  align-items: stretch;
  gap: 2px;
}

.row input[type='color'] {
  width: 40px;
  height: 24px;
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0;
  background: #fff;
}

.row input[type='range'] {
  width: 100%;
}

.note-colors {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.swatch {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 2px solid;
  cursor: pointer;
  display: inline-block;
}

.swatch.active {
  outline: 2px solid #2563eb;
  outline-offset: 1px;
}

.section-title {
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 2px;
}

.mini-btn {
  padding: 5px 4px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  color: var(--text);
  font-size: 12px;
}

.mini-btn:hover:not(:disabled) {
  background: #f1f5f9;
}

.mini-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
