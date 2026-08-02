import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/services/api'
import type { User, LoginRequest, RegisterRequest } from '@/types'

// 用户头像颜色池
const AVATAR_COLORS = [
  '#f87171', '#fb923c', '#fbbf24', '#a3e635', '#34d399',
  '#22d3ee', '#60a5fa', '#a78bfa', '#f472b6', '#fb7185'
]

function pickAvatarColor(username: string): string {
  let hash = 0
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

// 认证状态 Store
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(localStorage.getItem('token'))
  const isAuthenticated = computed(() => !!token.value && !!user.value)

  // 初始化：从 localStorage 恢复用户信息
  function initializeFromStorage(): void {
    const storedToken = localStorage.getItem('token')
    const storedUser = localStorage.getItem('user')
    if (storedToken) {
      token.value = storedToken
    }
    if (storedUser) {
      try {
        user.value = JSON.parse(storedUser) as User
      } catch {
        user.value = null
      }
    }
  }

  // 登录
  async function login(credentials: LoginRequest): Promise<void> {
    const response = await authApi.login(credentials)
    token.value = response.token
    user.value = { ...response.user, avatarColor: pickAvatarColor(response.user.username) }
    localStorage.setItem('token', response.token)
    localStorage.setItem('user', JSON.stringify(user.value))
  }

  // 注册
  async function register(data: RegisterRequest): Promise<void> {
    const response = await authApi.register(data)
    token.value = response.token
    user.value = { ...response.user, avatarColor: pickAvatarColor(response.user.username) }
    localStorage.setItem('token', response.token)
    localStorage.setItem('user', JSON.stringify(user.value))
  }

  // 获取当前用户信息
  async function fetchCurrentUser(): Promise<void> {
    if (!token.value) return
    const currentUser = await authApi.fetchCurrentUser()
    user.value = { ...currentUser, avatarColor: pickAvatarColor(currentUser.username) }
    localStorage.setItem('user', JSON.stringify(user.value))
  }

  // 登出
  function logout(): void {
    user.value = null
    token.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  return {
    user,
    token,
    isAuthenticated,
    initializeFromStorage,
    login,
    register,
    fetchCurrentUser,
    logout
  }
})
