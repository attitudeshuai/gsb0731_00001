<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import type { ApiError } from '../api/http'

const router = useRouter()
const auth = useAuthStore()

const usernameOrEmail = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function onSubmit() {
  error.value = ''
  if (!usernameOrEmail.value.trim()) {
    error.value = '请输入用户名或邮箱'
    return
  }
  if (!password.value) {
    error.value = '请输入密码'
    return
  }
  loading.value = true
  try {
    await auth.login(usernameOrEmail.value.trim(), password.value)
    router.push('/spaces')
  } catch (e) {
    error.value = (e as ApiError).message || '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card">
      <h1 class="auth-title">协作白板</h1>
      <p class="auth-sub">登录以开始协作</p>
      <form @submit.prevent="onSubmit">
        <div class="form-item">
          <label>用户名或邮箱</label>
          <input
            v-model="usernameOrEmail"
            class="input"
            type="text"
            placeholder="请输入用户名或邮箱"
            autocomplete="username"
          />
        </div>
        <div class="form-item">
          <label>密码</label>
          <input
            v-model="password"
            class="input"
            type="password"
            placeholder="请输入密码"
            autocomplete="current-password"
          />
        </div>
        <div v-if="error" class="error-text">{{ error }}</div>
        <button class="btn btn-primary submit-btn" type="submit" :disabled="loading">
          {{ loading ? '登录中…' : '登录' }}
        </button>
      </form>
      <p class="auth-switch">
        还没有账号？<router-link to="/register">立即注册</router-link>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.auth-card {
  width: 380px;
  max-width: calc(100vw - 40px);
  background: #fff;
  border-radius: 12px;
  padding: 32px 28px;
  box-shadow: var(--shadow);
  border: 1px solid var(--border);
}

.auth-title {
  margin: 0;
  font-size: 22px;
  text-align: center;
}

.auth-sub {
  margin: 6px 0 22px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}

.submit-btn {
  width: 100%;
  margin-top: 14px;
}

.auth-switch {
  margin: 16px 0 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
}
</style>
