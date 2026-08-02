<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { initials } from '@/utils/format'

const auth = useAuthStore()
const router = useRouter()

function logout() {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <header class="app-header">
    <div class="brand" @click="router.push('/spaces')">
      <span class="logo">🎨</span>
      <strong>协作白板</strong>
    </div>
    <div class="spacer" />
    <div v-if="auth.user" class="row user-box">
      <span class="avatar" :style="{ background: auth.user.avatarColor }">
        {{ initials(auth.user.displayName) }}
      </span>
      <span>{{ auth.user.displayName }}</span>
      <button class="secondary" @click="logout">退出</button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  background: var(--panel);
  border-bottom: 1px solid var(--border);
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 16px;
}
.logo {
  font-size: 20px;
}
.user-box {
  font-size: 14px;
}
</style>
