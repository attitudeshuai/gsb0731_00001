import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api'
import type { UserView } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('token'))
  const user = ref<UserView | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  function setSession(newToken: string, newUser: UserView) {
    token.value = newToken
    user.value = newUser
    localStorage.setItem('token', newToken)
  }

  async function login(username: string, password: string) {
    const res = await authApi.login({ username, password })
    setSession(res.token, res.user)
  }

  async function register(username: string, email: string, password: string, displayName?: string) {
    const res = await authApi.register({ username, email, password, displayName })
    setSession(res.token, res.user)
  }

  async function fetchMe() {
    if (!token.value) return
    try {
      user.value = await authApi.me()
    } catch {
      logout()
    }
  }

  function logout() {
    token.value = null
    user.value = null
    localStorage.removeItem('token')
  }

  return { token, user, isAuthenticated, login, register, fetchMe, logout }
})
