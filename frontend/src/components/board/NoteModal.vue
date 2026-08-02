<script setup lang="ts">
import { computed } from 'vue'
import { useBoardStore } from '../../stores/board'
import { NOTE_COLORS, renderMarkdown, saveNoteModal } from '../../board/notes'

const store = useBoardStore()

const preview = computed(() => renderMarkdown(store.noteModal.markdown))

function pickColor(key: string) {
  store.noteModal.color = key
}
</script>

<template>
  <div v-if="store.noteModal.visible" class="modal-mask" @click.self="store.noteModal.visible = false">
    <div class="modal note-modal">
      <h3>编辑便签</h3>
      <div class="note-colors">
        <span
          v-for="(c, key) in NOTE_COLORS"
          :key="key"
          class="swatch"
          :class="{ active: store.noteModal.color === key }"
          :style="{ background: c.bg, borderColor: c.border }"
          :title="c.name"
          @click="pickColor(String(key))"
        ></span>
      </div>
      <div class="note-edit">
        <textarea
          v-model="store.noteModal.markdown"
          class="note-source"
          placeholder="支持 Markdown 语法，例如：**加粗**、- 列表、# 标题"
          rows="12"
        ></textarea>
        <div class="note-preview" v-html="preview"></div>
      </div>
      <div class="modal-footer">
        <button class="btn" @click="store.noteModal.visible = false">取消</button>
        <button class="btn btn-primary" @click="saveNoteModal">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.note-modal {
  width: 720px;
}

.note-colors {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.swatch {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: 2px solid;
  cursor: pointer;
  display: inline-block;
}

.swatch.active {
  outline: 2px solid #2563eb;
  outline-offset: 1px;
}

.note-edit {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.note-source {
  width: 100%;
  resize: vertical;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 13px;
  outline: none;
}

.note-source:focus {
  border-color: var(--primary);
}

.note-preview {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
  font-size: 13px;
  overflow: auto;
  max-height: 300px;
  background: #fafafa;
}

.note-preview :deep(h1),
.note-preview :deep(h2),
.note-preview :deep(h3) {
  margin: 8px 0 4px;
}

.note-preview :deep(p) {
  margin: 4px 0;
}

.note-preview :deep(ul) {
  margin: 4px 0;
  padding-left: 18px;
}
</style>
