<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const username = ref('')
const password = ref('')
const localError = ref('')

async function submit() {
  localError.value = ''
  try {
    await auth.login({ username: username.value, password: password.value })
    const redirect = (route.query.redirect as string) || '/'
    router.push(redirect)
  } catch (e: any) {
    localError.value = e.message
  }
}
</script>

<template>
  <div class="auth-wrap">
    <form class="card auth-card" @submit.prevent="submit">
      <h1>Sign in</h1>
      <p class="subtitle">Collaborate on whiteboards in real time.</p>

      <label>Username</label>
      <input class="input" v-model="username" autocomplete="username" required />

      <label>Password</label>
      <input class="input" type="password" v-model="password" autocomplete="current-password" required />

      <p v-if="localError" class="error">{{ localError }}</p>

      <button class="btn" type="submit" :disabled="auth.loading">
        {{ auth.loading ? 'Signing in...' : 'Sign in' }}
      </button>

      <p class="switch">
        No account? <RouterLink to="/register">Create one</RouterLink>
      </p>
    </form>
  </div>
</template>

<style scoped>
.auth-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #eef2ff, #f5f3ff);
}
.auth-card {
  width: 380px;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
h1 { margin: 0; font-size: 24px; }
.subtitle { margin: 0 0 12px; color: var(--muted); font-size: 14px; }
label { font-size: 13px; font-weight: 500; margin-top: 8px; }
.error { color: var(--danger); font-size: 13px; margin: 4px 0; }
.btn { margin-top: 12px; padding: 10px; }
.switch { text-align: center; font-size: 14px; color: var(--muted); margin-top: 16px; }
.switch a { color: var(--primary); text-decoration: none; font-weight: 500; }
</style>
