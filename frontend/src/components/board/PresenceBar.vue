<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import { useBoardStore } from '../../stores/board'
import { colorFor } from '../../utils'

const store = useBoardStore()
const auth = useAuthStore()

const users = computed(() => {
  const me = auth.currentUser?.username
  const list = [...store.onlineUsers]
  list.sort((a, b) => {
    if (a === me) return -1
    if (b === me) return 1
    return a.localeCompare(b)
  })
  return list
})
</script>

<template>
  <div class="presence">
    <span v-for="u in users" :key="u" class="presence-user">
      <i class="dot" :style="{ background: colorFor(u) }"></i>
      {{ u }}<em v-if="u === auth.currentUser?.username">（我）</em>
    </span>
    <span v-if="!users.length" class="presence-user">仅我在线</span>
  </div>
</template>

<style scoped>
.presence {
  position: absolute;
  top: 10px;
  right: 12px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  max-width: 60%;
  z-index: 20;
  pointer-events: none;
}

.presence-user {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 12px;
  box-shadow: var(--shadow);
}

.presence-user em {
  font-style: normal;
  color: var(--text-secondary);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
</style>
