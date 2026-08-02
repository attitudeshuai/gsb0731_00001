<script setup lang="ts">
const emit = defineEmits<{
  (e: 'export-png'): void
  (e: 'export-svg'): void
  (e: 'export-pdf'): void
  (e: 'close'): void
}>()
</script>

<template>
  <div class="export-menu">
    <button class="export-item" @click="emit('export-png')">
      <span class="export-icon">🖼</span>
      <span>导出为 PNG</span>
    </button>
    <button class="export-item" @click="emit('export-svg')">
      <span class="export-icon">📐</span>
      <span>导出为 SVG</span>
    </button>
    <button class="export-item" @click="emit('export-pdf')">
      <span class="export-icon">📄</span>
      <span>导出为 PDF</span>
    </button>
  </div>
</template>
