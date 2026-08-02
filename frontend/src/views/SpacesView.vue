<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { http } from '../api/http'
import type { ApiError } from '../api/http'
import { useAuthStore } from '../stores/auth'
import type { Space } from '../types'

const router = useRouter()
const auth = useAuthStore()

const spaces = ref<Space[]>([])
const keyword = ref('')
const loading = ref(false)
const error = ref('')

const showCreate = ref(false)
const newName = ref('')
const createError = ref('')
const creating = ref(false)

function fmtTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString()
}

async function loadSpaces() {
  loading.value = true
  error.value = ''
  try {
    spaces.value = await http.get<Space[]>('/spaces', { keyword: keyword.value.trim() || undefined })
  } catch (e) {
    error.value = (e as ApiError).message || '加载空间失败'
  } finally {
    loading.value = false
  }
}

async function onCreate() {
  createError.value = ''
  if (!newName.value.trim()) {
    createError.value = '请输入空间名称'
    return
  }
  creating.value = true
  try {
    const space = await http.post<Space>('/spaces', { name: newName.value.trim() })
    showCreate.value = false
    newName.value = ''
    router.push(`/spaces/${space.id}`)
  } catch (e) {
    createError.value = (e as ApiError).message || '创建失败'
  } finally {
    creating.value = false
  }
}

async function onDelete(space: Space) {
  if (!window.confirm(`确定删除空间「${space.name}」吗？该空间下的所有白板都会被删除。`)) return
  try {
    await http.del(`/spaces/${space.id}`)
    await loadSpaces()
  } catch (e) {
    window.alert((e as ApiError).message || '删除失败')
  }
}

function onLogout() {
  auth.logout()
  router.push('/login')
}

onMounted(async () => {
  try {
    await auth.fetchMe()
  } catch {
    /* 401 已在 http 层处理 */
  }
  await loadSpaces()
})
</script>

<template>
  <div class="page">
    <header class="topbar">
      <div class="brand">协作白板</div>
      <div class="user-area">
        <span v-if="auth.currentUser" class="username">{{ auth.currentUser.username }}</span>
        <button class="btn btn-sm" @click="onLogout">退出登录</button>
      </div>
    </header>

    <main class="content">
      <div class="content-head">
        <h2>我的空间</h2>
        <div class="head-actions">
          <input
            v-model="keyword"
            class="input search-input"
            placeholder="搜索空间名称…"
            @keyup.enter="loadSpaces"
          />
          <button class="btn" @click="loadSpaces">搜索</button>
          <button class="btn btn-primary" @click="showCreate = true">新建空间</button>
        </div>
      </div>

      <div v-if="error" class="error-text">{{ error }}</div>
      <div v-if="loading" class="hint">加载中…</div>
      <div v-else-if="spaces.length === 0" class="hint">暂无空间，点击「新建空间」开始吧</div>

      <div class="card-grid">
        <div v-for="s in spaces" :key="s.id" class="space-card" @click="router.push(`/spaces/${s.id}`)">
          <div class="space-name">{{ s.name }}</div>
          <div class="space-meta">更新于 {{ fmtTime(s.updatedAt) }}</div>
          <div class="space-actions">
            <button class="btn btn-sm" @click.stop="router.push(`/spaces/${s.id}`)">进入</button>
            <button class="btn btn-sm btn-danger" @click.stop="onDelete(s)">删除</button>
          </div>
        </div>
      </div>
    </main>

    <div v-if="showCreate" class="modal-mask" @click.self="showCreate = false">
      <div class="modal">
        <h3>新建空间</h3>
        <div class="form-item">
          <label>空间名称</label>
          <input v-model="newName" class="input" placeholder="例如：产品设计组" @keyup.enter="onCreate" />
        </div>
        <div v-if="createError" class="error-text">{{ createError }}</div>
        <div class="modal-footer">
          <button class="btn" @click="showCreate = false">取消</button>
          <button class="btn btn-primary" :disabled="creating" @click="onCreate">
            {{ creating ? '创建中…' : '创建' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 24px;
  background: #fff;
  border-bottom: 1px solid var(--border);
}

.brand {
  font-weight: 600;
  font-size: 16px;
}

.user-area {
  display: flex;
  align-items: center;
  gap: 12px;
}

.username {
  color: var(--text-secondary);
}

.content {
  flex: 1;
  padding: 24px;
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
}

.content-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}

.content-head h2 {
  margin: 0;
  font-size: 18px;
}

.head-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.search-input {
  width: 220px;
}

.hint {
  color: var(--text-secondary);
  padding: 40px 0;
  text-align: center;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.space-card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  cursor: pointer;
  transition: box-shadow 0.15s, transform 0.15s;
}

.space-card:hover {
  box-shadow: var(--shadow);
  transform: translateY(-2px);
}

.space-name {
  font-weight: 600;
  font-size: 15px;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.space-meta {
  color: var(--text-secondary);
  font-size: 12px;
  margin-bottom: 12px;
}

.space-actions {
  display: flex;
  gap: 8px;
}
</style>
