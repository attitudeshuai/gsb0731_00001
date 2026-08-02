<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { errMessage } from '@/utils/format'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    const redirect = (route.query.redirect as string) || '/spaces'
    router.push(redirect)
  } catch (e) {
    error.value = errMessage(e, '登录失败，请检查用户名和密码')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-wrapper">
    <form class="card auth-card" @submit.prevent="submit">
      <h1>登录协作白板</h1>
      <p class="muted">Real-time Collaborative Whiteboard</p>

      <label>用户名</label>
      <input v-model="username" autocomplete="username" placeholder="请输入用户名" required />

      <label>密码</label>
      <input v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" required />

      <p v-if="error" class="error-text">{{ error }}</p>

      <button type="submit" :disabled="loading">{{ loading ? '登录中…' : '登录' }}</button>
      <p class="muted switch">还没有账号？<RouterLink to="/register">立即注册</RouterLink></p>
    </form>
  </div>
</template>

<style scoped>
.auth-wrapper {
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.auth-card {
  width: 360px;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.auth-card h1 {
  margin: 0;
  font-size: 22px;
}
.auth-card label {
  font-size: 13px;
  font-weight: 600;
  margin-top: 8px;
}
.auth-card button {
  margin-top: 16px;
}
.switch {
  text-align: center;
  margin-top: 8px;
  font-size: 13px;
}
</style>
