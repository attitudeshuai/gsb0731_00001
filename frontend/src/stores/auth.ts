import { defineStore } from 'pinia'
import { ref } from 'vue'
import { http } from '../api/http'
import type { AuthResponse, User } from '../types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('token') || '')
  const currentUser = ref<User | null>(null)

  function applyAuth(resp: AuthResponse) {
    token.value = resp.token
    currentUser.value = resp.user
    localStorage.setItem('token', resp.token)
  }

  async function login(usernameOrEmail: string, password: string) {
    const resp = await http.post<AuthResponse>('/auth/login', { usernameOrEmail, password })
    applyAuth(resp)
  }

  async function register(username: string, email: string, password: string) {
    const resp = await http.post<AuthResponse>('/auth/register', { username, email, password })
    applyAuth(resp)
  }

  async function fetchMe() {
    currentUser.value = await http.get<User>('/auth/me')
  }

  function logout() {
    token.value = ''
    currentUser.value = null
    localStorage.removeItem('token')
  }

  return { token, currentUser, login, register, fetchMe, logout }
})
