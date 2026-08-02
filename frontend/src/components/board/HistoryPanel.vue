<script setup lang="ts">
import { useBoardStore } from '../../stores/board'
import { refreshOperations } from '../../board/collab'
import { describeOperation, toLocalTime } from '../../utils'

const store = useBoardStore()
</script>

<template>
  <aside v-if="store.showHistory" class="side-panel">
    <div class="panel-title">
      <span>操作历史</span>
      <button class="refresh-btn" @click="refreshOperations">刷新</button>
    </div>
    <div class="panel-body">
      <div v-for="op in store.operations" :key="op.id" class="op-item">
        <div class="op-head">
          <span class="op-user">{{ op.username }}</span>
          <span class="op-time">{{ toLocalTime(op.createdAt) }}</span>
        </div>
        <div class="op-desc">{{ describeOperation(op) }}</div>
      </div>
      <div v-if="!store.operations.length" class="empty">暂无记录</div>
    </div>
  </aside>
</template>

<style scoped>
.side-panel {
  width: 260px;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.refresh-btn {
  border: 1px solid var(--border);
  background: #fff;
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.refresh-btn:hover {
  background: #f1f5f9;
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 6px;
}

.op-item {
  padding: 6px 8px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
}

.op-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.op-user {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.op-time {
  color: var(--text-secondary);
  flex-shrink: 0;
  font-size: 11px;
}

.op-desc {
  color: var(--text-secondary);
  margin-top: 2px;
}

.empty {
  color: var(--text-secondary);
  text-align: center;
  padding: 24px 0;
  font-size: 12px;
}
</style>
