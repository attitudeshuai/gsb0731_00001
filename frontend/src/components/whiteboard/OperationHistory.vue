<script setup lang="ts">
import { useCollaborationStore } from '@/stores/collaboration'
import { formatDistanceToNow } from 'date-fns'
import { zhCN } from 'date-fns/locale'

const collaborationStore = useCollaborationStore()

const actionLabels: Record<string, string> = {
  add: '添加对象',
  modify: '修改对象',
  remove: '删除对象',
  clear: '清空画布',
  'full-sync-request': '全量同步请求'
}

function formatTime(timestamp: string): string {
  try {
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true, locale: zhCN })
  } catch {
    return timestamp
  }
}
</script>

<template>
  <div class="panel history-panel">
    <h3 class="panel-title">操作历史</h3>
    <div v-if="collaborationStore.operationHistory.length === 0" class="panel-empty">
      暂无操作记录
    </div>
    <div v-else class="timeline">
      <div
        v-for="log in collaborationStore.operationHistory"
        :key="log.id"
        class="timeline-item"
      >
        <div class="timeline-dot"></div>
        <div class="timeline-content">
          <div class="timeline-header">
            <span class="timeline-user">{{ log.username }}</span>
            <span class="timeline-action">{{ actionLabels[log.action] || log.action }}</span>
          </div>
          <span class="timeline-time">{{ formatTime(log.timestamp) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
