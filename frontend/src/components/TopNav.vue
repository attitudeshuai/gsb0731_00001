<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()

function logout() {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <header class="topnav">
    <div class="brand" @click="router.push('/')">
      <span class="logo-dot"></span>
      <span>CollabBoard</span>
    </div>
    <div class="spacer"></div>
    <div v-if="auth.user" class="user">
      <span class="avatar" :style="{ background: auth.user.avatarColor }">
        {{ auth.user.displayName?.charAt(0).toUpperCase() || auth.user.username.charAt(0).toUpperCase() }}
      </span>
      <span class="username">{{ auth.user.displayName || auth.user.username }}</span>
      <button class="btn-ghost" @click="logout">Logout</button>
    </div>
  </header>
</template>

<style scoped>
.topnav {
  height: 56px;
  background: #fff;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  padding: 0 24px;
  gap: 16px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 18px;
  cursor: pointer;
}
.logo-dot {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: linear-gradient(135deg, var(--primary), #8b5cf6);
}
.spacer { flex: 1; }
.user { display: flex; align-items: center; gap: 10px; }
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
}
.username { font-size: 14px; color: var(--text); }
</style>
