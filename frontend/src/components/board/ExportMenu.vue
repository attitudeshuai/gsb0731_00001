<script setup lang="ts">
import { ref } from 'vue'
import { exportPDF, exportPNG, exportSVG } from '../../board/export'

const open = ref(false)

function run(fn: () => void) {
  fn()
  open.value = false
}
</script>

<template>
  <div class="export-menu">
    <button class="hdr-btn" @click="open = !open">导出 ▾</button>
    <div v-if="open" class="dropdown" @mouseleave="open = false">
      <button @click="run(exportPNG)">导出 PNG</button>
      <button @click="run(exportSVG)">导出 SVG</button>
      <button @click="run(exportPDF)">导出 PDF</button>
    </div>
  </div>
</template>

<style scoped>
.export-menu {
  position: relative;
}

.hdr-btn {
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  font-size: 13px;
}

.hdr-btn:hover {
  background: #f1f5f9;
}

.dropdown {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(15, 23, 42, 0.12);
  display: flex;
  flex-direction: column;
  min-width: 120px;
  z-index: 50;
  overflow: hidden;
}

.dropdown button {
  border: none;
  background: #fff;
  text-align: left;
  padding: 8px 14px;
  font-size: 13px;
}

.dropdown button:hover {
  background: #f1f5f9;
}
</style>
