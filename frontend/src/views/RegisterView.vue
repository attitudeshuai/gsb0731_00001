<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import type { ApiError } from '../api/http'

const router = useRouter()
const auth = useAuthStore()

const username = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const loading = ref(false)

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function onSubmit() {
  error.value = ''
  if (!username.value.trim()) {
    error.value = '请输入用户名'
    return
  }
  if (username.value.trim().length < 2) {
    error.value = '用户名至少 2 个字符'
    return
  }
  if (!emailRe.test(email.value.trim())) {
    error.value = '请输入有效的邮箱地址'
    return
  }
  if (password.value.length < 6) {
    error.value = '密码至少 6 位'
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = '两次输入的密码不一致'
    return
  }
  loading.value = true
  try {
    await auth.register(username.value.trim(), email.value.trim(), password.value)
    router.push('/spaces')
  } catch (e) {
    error.value = (e as ApiError).message || '注册失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card">
      <h1 class="auth-title">创建账号</h1>
      <p class="auth-sub">注册后即可创建协作空间</p>
      <form @submit.prevent="onSubmit">
        <div class="form-item">
          <label>用户名</label>
          <input
            v-model="username"
            class="input"
            type="text"
            placeholder="请输入用户名"
            autocomplete="username"
          />
        </div>
        <div class="form-item">
          <label>邮箱</label>
          <input
            v-model="email"
            class="input"
            type="email"
            placeholder="请输入邮箱"
            autocomplete="email"
          />
        </div>
        <div class="form-item">
          <label>密码</label>
          <input
            v-model="password"
            class="input"
            type="password"
            placeholder="至少 6 位"
            autocomplete="new-password"
          />
        </div>
        <div class="form-item">
          <label>确认密码</label>
          <input
            v-model="confirmPassword"
            class="input"
            type="password"
            placeholder="再次输入密码"
            autocomplete="new-password"
          />
        </div>
        <div v-if="error" class="error-text">{{ error }}</div>
        <button class="btn btn-primary submit-btn" type="submit" :disabled="loading">
          {{ loading ? '注册中…' : '注册' }}
        </button>
      </form>
      <p class="auth-switch">
        已有账号？<router-link to="/login">去登录</router-link>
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
