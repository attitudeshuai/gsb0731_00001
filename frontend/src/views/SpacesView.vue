<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSpacesStore } from '@/stores/spaces'
import { useAuthStore } from '@/stores/auth'
import { format } from 'date-fns'

const router = useRouter()
const spacesStore = useSpacesStore()
const authStore = useAuthStore()

const searchQuery = ref('')
const showCreateModal = ref(false)
const newSpaceName = ref('')
const newSpaceDescription = ref('')
const createError = ref('')
const creating = ref(false)

const filteredSpaces = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return spacesStore.spaces
  return spacesStore.spaces.filter(
    (s) => s.name.toLowerCase().includes(query) || (s.description?.toLowerCase().includes(query) ?? false)
  )
})

onMounted(async () => {
  await spacesStore.fetchSpaces()
})

function openCreateModal(): void {
  newSpaceName.value = ''
  newSpaceDescription.value = ''
  createError.value = ''
  showCreateModal.value = true
}

async function handleCreateSpace(): Promise<void> {
  createError.value = ''
  if (!newSpaceName.value.trim()) {
    createError.value = '请输入空间名称'
    return
  }
  creating.value = true
  try {
    const space = await spacesStore.createSpace({
      name: newSpaceName.value.trim(),
      description: newSpaceDescription.value.trim() || undefined
    })
    showCreateModal.value = false
    router.push(`/spaces/${space.id}`)
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string } } }
    createError.value = err.response?.data?.message || '创建空间失败'
  } finally {
    creating.value = false
  }
}

async function handleDeleteSpace(spaceId: number, event: Event): Promise<void> {
  event.stopPropagation()
  if (!confirm('确定要删除此空间吗？空间下的所有白板将被删除。')) return
  await spacesStore.deleteSpace(spaceId)
}

function openSpace(spaceId: number): void {
  router.push(`/spaces/${spaceId}`)
}

function handleLogout(): void {
  authStore.logout()
  router.push('/login')
}

function formatDate(dateStr: string): string {
  return format(new Date(dateStr), 'yyyy-MM-dd HH:mm')
}
</script>

<template>
  <div class="page-layout">
    <header class="top-bar">
      <div class="top-bar-left">
        <h1 class="app-logo">协作白板</h1>
      </div>
      <div class="top-bar-right">
        <span class="user-info">
          <span class="avatar" :style="{ backgroundColor: authStore.user?.avatarColor }">
            {{ authStore.user?.username?.charAt(0).toUpperCase() }}
          </span>
          {{ authStore.user?.displayName || authStore.user?.username }}
        </span>
        <button class="btn btn-ghost" @click="handleLogout">退出登录</button>
      </div>
    </header>

    <main class="main-content">
      <div class="section-header">
        <h2>我的空间</h2>
        <div class="section-actions">
          <input
            v-model="searchQuery"
            type="text"
            class="search-input"
            placeholder="搜索空间..."
          />
          <button class="btn btn-primary" @click="openCreateModal">+ 创建空间</button>
        </div>
      </div>

      <div v-if="spacesStore.loading" class="loading-state">加载中...</div>

      <div v-else-if="filteredSpaces.length === 0" class="empty-state">
        <p v-if="searchQuery">没有找到匹配的空间</p>
        <template v-else>
          <p>还没有任何空间</p>
          <button class="btn btn-primary" @click="openCreateModal">创建第一个空间</button>
        </template>
      </div>

      <div v-else class="spaces-grid">
        <div
          v-for="space in filteredSpaces"
          :key="space.id"
          class="space-card"
          @click="openSpace(space.id)"
        >
          <div class="space-card-header">
            <h3>{{ space.name }}</h3>
            <button class="icon-btn danger" title="删除空间" @click="handleDeleteSpace(space.id, $event)">
              ✕
            </button>
          </div>
          <p class="space-description">{{ space.description || '暂无描述' }}</p>
          <div class="space-card-footer">
            <span>创建于 {{ formatDate(space.createdAt) }}</span>
          </div>
        </div>
      </div>
    </main>

    <!-- 创建空间弹窗 -->
    <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
      <div class="modal">
        <h3>创建新空间</h3>
        <div class="form-group">
          <label>空间名称</label>
          <input v-model="newSpaceName" type="text" placeholder="输入空间名称" />
        </div>
        <div class="form-group">
          <label>描述（可选）</label>
          <textarea v-model="newSpaceDescription" rows="3" placeholder="输入空间描述"></textarea>
        </div>
        <div v-if="createError" class="error-text">{{ createError }}</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="showCreateModal = false">取消</button>
          <button class="btn btn-primary" :disabled="creating" @click="handleCreateSpace">
            {{ creating ? '创建中...' : '创建' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
