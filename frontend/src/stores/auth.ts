import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api, setToken, clearToken, getToken } from '@/api/client'
import type { User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(getToken())
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  async function register(payload: { username: string; email: string; password: string; displayName?: string }) {
    loading.value = true
    error.value = null
    try {
      const res = await api.register(payload)
      setToken(res.token)
      token.value = res.token
      user.value = {
        id: res.userId,
        username: res.username,
        displayName: res.displayName,
        avatarColor: res.avatarColor
      }
    } catch (e: any) {
      error.value = e.message
      throw e
    } finally {
      loading.value = false
    }
  }

  async function login(payload: { username: string; password: string }) {
    loading.value = true
    error.value = null
    try {
      const res = await api.login(payload)
      setToken(res.token)
      token.value = res.token
      user.value = {
        id: res.userId,
        username: res.username,
        displayName: res.displayName,
        avatarColor: res.avatarColor
      }
    } catch (e: any) {
      error.value = e.message
      throw e
    } finally {
      loading.value = false
    }
  }

  async function fetchMe() {
    if (!token.value) return
    try {
      const me = await api.me()
      user.value = {
        id: me.id,
        username: me.username,
        displayName: me.displayName,
        email: me.email,
        avatarColor: me.avatarColor,
        createdAt: me.createdAt
      }
    } catch {
      logout()
    }
  }

  function logout() {
    clearToken()
    token.value = null
    user.value = null
  }

  return { user, token, loading, error, isAuthenticated, register, login, fetchMe, logout }
})
