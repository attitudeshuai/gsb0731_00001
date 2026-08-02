<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { errMessage } from '@/utils/format'

const auth = useAuthStore()
const router = useRouter()

const username = ref('')
const email = ref('')
const displayName = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.register(username.value.trim(), email.value.trim(), password.value, displayName.value.trim())
    router.push('/spaces')
  } catch (e) {
    error.value = errMessage(e, '注册失败')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-wrapper">
    <form class="card auth-card" @submit.prevent="submit">
      <h1>注册账号</h1>
      <p class="muted">创建你的协作白板账号</p>

      <label>用户名</label>
      <input v-model="username" placeholder="至少 3 个字符" required minlength="3" />

      <label>邮箱</label>
      <input v-model="email" type="email" placeholder="you@example.com" required />

      <label>昵称（可选）</label>
      <input v-model="displayName" placeholder="展示名称" />

      <label>密码</label>
      <input v-model="password" type="password" placeholder="至少 6 个字符" required minlength="6" />

      <p v-if="error" class="error-text">{{ error }}</p>

      <button type="submit" :disabled="loading">{{ loading ? '注册中…' : '注册' }}</button>
      <p class="muted switch">已有账号？<RouterLink to="/login">去登录</RouterLink></p>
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
