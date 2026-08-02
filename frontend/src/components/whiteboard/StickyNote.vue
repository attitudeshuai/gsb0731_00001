<script setup lang="ts">
import { ref } from 'vue'
import { marked } from 'marked'

const showEditor = ref(false)
const editingContent = ref('')
const editingColor = ref('#fef08a')

// 打开便签编辑弹框
function openEditor(content: string, color: string): void {
  editingContent.value = content
  editingColor.value = color
  showEditor.value = true
}

// 渲染 Markdown 预览
function renderMarkdown(content: string): string {
  return marked.parse(content, { async: false }) as string
}

defineExpose({ openEditor })
</script>

<template>
  <Teleport to="body">
    <div v-if="showEditor" class="modal-overlay" @click.self="showEditor = false">
      <div class="modal sticky-editor-modal" :style="{ borderColor: editingColor }">
        <h3>编辑便签</h3>
        <div class="sticky-edit-grid">
          <div class="form-group">
            <label>内容（支持 Markdown）</label>
            <textarea
              v-model="editingContent"
              rows="10"
              class="sticky-textarea"
              placeholder="输入便签内容，支持 Markdown..."
            ></textarea>
          </div>
          <div class="sticky-preview">
            <label>预览</label>
            <div class="markdown-preview" v-html="renderMarkdown(editingContent)"></div>
          </div>
        </div>
        <div class="form-group">
          <label>便签颜色</label>
          <div class="color-preset">
            <button
              v-for="color in ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#e9d5ff']"
              :key="color"
              class="color-swatch"
              :class="{ selected: editingColor === color }"
              :style="{ backgroundColor: color }"
              @click="editingColor = color"
            ></button>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="showEditor = false">取消</button>
          <button class="btn btn-primary" @click="showEditor = false">完成</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
