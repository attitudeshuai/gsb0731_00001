<script setup lang="ts">
import { useCollaborationStore } from '@/stores/collaboration'
import { useAuthStore } from '@/stores/auth'

const collaborationStore = useCollaborationStore()
const authStore = useAuthStore()

function getInitial(name: string): string {
  return name.charAt(0).toUpperCase()
}
</script>

<template>
  <div class="panel collaborators-panel">
    <h3 class="panel-title">
      在线协作者
      <span class="badge">{{ collaborationStore.collaborators.length + 1 }}</span>
    </h3>
    <div class="collaborator-list">
      <div class="collaborator-item self">
        <span class="avatar" :style="{ backgroundColor: authStore.user?.avatarColor }">
          {{ getInitial(authStore.user?.username || '我') }}
        </span>
        <span class="collaborator-name">{{ authStore.user?.username }} (我)</span>
        <span class="status-dot online"></span>
      </div>
      <div
        v-for="collab in collaborationStore.collaborators"
        :key="collab.userId"
        class="collaborator-item"
      >
        <span class="avatar" :style="{ backgroundColor: collab.avatarColor }">
          {{ getInitial(collab.username) }}
        </span>
        <span class="collaborator-name">{{ collab.username }}</span>
        <span class="status-dot online"></span>
      </div>
    </div>
  </div>
</template>
