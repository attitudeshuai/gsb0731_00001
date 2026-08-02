<script setup lang="ts">
import { useBoardStore } from '../../stores/board'
import { moveLayer, selectLayer, toggleHidden, toggleLock } from '../../board/boardCanvas'

const store = useBoardStore()
</script>

<template>
  <aside v-if="store.showLayers" class="side-panel">
    <div class="panel-title">图层（{{ store.layers.length }}）</div>
    <div class="panel-body">
      <div
        v-for="item in store.layers"
        :key="item.uid"
        class="layer-item"
        :class="{ hidden: item.hidden }"
        @click="selectLayer(item.uid)"
      >
        <span class="layer-label" :title="item.label">{{ item.label }}</span>
        <span class="layer-actions" @click.stop>
          <button title="上移一层" @click="moveLayer(item.uid, 1)">↑</button>
          <button title="下移一层" @click="moveLayer(item.uid, -1)">↓</button>
          <button :title="item.locked ? '解锁' : '锁定'" @click="toggleLock(item.uid)">
            {{ item.locked ? '解锁' : '锁定' }}
          </button>
          <button :title="item.hidden ? '显示' : '隐藏'" @click="toggleHidden(item.uid)">
            {{ item.hidden ? '显示' : '隐藏' }}
          </button>
        </span>
      </div>
      <div v-if="!store.layers.length" class="empty">暂无对象</div>
    </div>
  </aside>
</template>

<style scoped>
.side-panel {
  width: 230px;
  flex-shrink: 0;
  background: #fff;
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-title {
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
  border-bottom: 1px solid var(--border);
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 6px;
}

.layer-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 6px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
}

.layer-item:hover {
  background: #f1f5f9;
}

.layer-item.hidden .layer-label {
  opacity: 0.45;
  text-decoration: line-through;
}

.layer-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.layer-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.layer-actions button {
  border: 1px solid var(--border);
  background: #fff;
  border-radius: 4px;
  padding: 1px 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.layer-actions button:hover {
  background: #e2e8f0;
  color: var(--text);
}

.empty {
  color: var(--text-secondary);
  text-align: center;
  padding: 24px 0;
  font-size: 12px;
}
</style>
