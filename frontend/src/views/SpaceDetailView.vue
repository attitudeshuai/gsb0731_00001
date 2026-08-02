<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSpacesStore } from '@/stores/spaces'
import { useWhiteboardStore } from '@/stores/whiteboard'
import { format } from 'date-fns'

const router = useRouter()
const route = useRoute()
const spacesStore = useSpacesStore()
const whiteboardStore = useWhiteboardStore()

const spaceId = Number(route.params.id)
const showCreateWhiteboard = ref(false)
const newWhiteboardTitle = ref('')
const showInviteModal = ref(false)
const inviteUsername = ref('')
const inviteRole = ref<'editor' | 'viewer'>('editor')
const inviteError = ref('')
const actionError = ref('')

onMounted(async () => {
  await loadData()
})

watch(() => route.params.id, async (newId) => {
  if (newId) {
    const id = Number(newId)
    await spacesStore.fetchSpace(id)
    await whiteboardStore.fetchWhiteboards(id)
    await spacesStore.fetchMembers(id)
  }
})

async function loadData(): Promise<void> {
  actionError.value = ''
  try {
    await Promise.all([
      spacesStore.fetchSpace(spaceId),
      whiteboardStore.fetchWhiteboards(spaceId),
      spacesStore.fetchMembers(spaceId)
    ])
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string } } }
    actionError.value = err.response?.data?.message || '加载数据失败'
  }
}

async function handleCreateWhiteboard(): Promise<void> {
  actionError.value = ''
  if (!newWhiteboardTitle.value.trim()) return
  try {
    const wb = await whiteboardStore.createWhiteboard(spaceId, {
      title: newWhiteboardTitle.value.trim()
    })
    showCreateWhiteboard.value = false
    newWhiteboardTitle.value = ''
    router.push(`/whiteboard/${wb.id}`)
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string } } }
    actionError.value = err.response?.data?.message || '创建白板失败'
  }
}

async function handleInviteMember(): Promise<void> {
  inviteError.value = ''
  if (!inviteUsername.value.trim()) {
    inviteError.value = '请输入用户名'
    return
  }
  try {
    await spacesStore.inviteMember(spaceId, {
      username: inviteUsername.value.trim(),
      role: inviteRole.value
    })
    showInviteModal.value = false
    inviteUsername.value = ''
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string } } }
    inviteError.value = err.response?.data?.message || '邀请成员失败'
  }
}

async function handleDeleteWhiteboard(wbId: number, event: Event): Promise<void> {
  event.stopPropagation()
  if (!confirm('确定要删除此白板吗？')) return
  await whiteboardStore.deleteWhiteboard(wbId)
}

function openWhiteboard(wbId: number): void {
  router.push(`/whiteboard/${wbId}`)
}

function goBack(): void {
  spacesStore.resetCurrentSpace()
  router.push('/')
}

function formatDate(dateStr: string): string {
  return format(new Date(dateStr), 'yyyy-MM-dd HH:mm')
}
</script>

<template>
  <div class="page-layout">
    <header class="top-bar">
      <div class="top-bar-left">
        <button class="btn btn-ghost" @click="goBack">← 返回</button>
        <h1 class="page-title">{{ spacesStore.currentSpace?.name || '空间详情' }}</h1>
      </div>
    </header>

    <main class="main-content">
      <div v-if="actionError" class="error-banner">{{ actionError }}</div>

      <div v-if="spacesStore.loading" class="loading-state">加载中...</div>

      <template v-else>
        <p v-if="spacesStore.currentSpace?.description" class="space-detail-desc">
          {{ spacesStore.currentSpace.description }}
        </p>

        <div class="detail-sections">
          <section class="detail-section">
            <div class="section-header">
              <h2>白板列表</h2>
              <button class="btn btn-primary" @click="showCreateWhiteboard = true">+ 新建白板</button>
            </div>

            <div v-if="whiteboardStore.whiteboards.length === 0" class="empty-inline">
              暂无白板，点击"新建白板"开始创作
            </div>

            <div v-else class="whiteboard-list">
              <div
                v-for="wb in whiteboardStore.whiteboards"
                :key="wb.id"
                class="whiteboard-item"
                @click="openWhiteboard(wb.id)"
              >
                <div class="whiteboard-thumb">
                  <span class="wb-icon">▢</span>
                </div>
                <div class="whiteboard-info">
                  <h4>{{ wb.title }}</h4>
                  <span class="whiteboard-meta">更新于 {{ formatDate(wb.updatedAt) }}</span>
                </div>
                <button class="icon-btn danger" title="删除白板" @click="handleDeleteWhiteboard(wb.id, $event)">
                  ✕
                </button>
              </div>
            </div>
          </section>

          <section class="detail-section">
            <div class="section-header">
              <h2>成员列表</h2>
              <button class="btn btn-secondary" @click="showInviteModal = true">+ 邀请成员</button>
            </div>

            <div class="member-list">
              <div v-for="member in spacesStore.members" :key="member.id" class="member-item">
                <span class="avatar" :style="{ backgroundColor: member.avatarColor }">
                  {{ member.username.charAt(0).toUpperCase() }}
                </span>
                <div class="member-info">
                  <span class="member-name">{{ member.username }}</span>
                  <span class="member-role">{{ member.role === 'owner' ? '所有者' : member.role === 'editor' ? '编辑者' : '查看者' }}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>

    <!-- 新建白板弹窗 -->
    <div v-if="showCreateWhiteboard" class="modal-overlay" @click.self="showCreateWhiteboard = false">
      <div class="modal">
        <h3>新建白板</h3>
        <div class="form-group">
          <label>白板标题</label>
          <input v-model="newWhiteboardTitle" type="text" placeholder="输入白板标题" />
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="showCreateWhiteboard = false">取消</button>
          <button class="btn btn-primary" @click="handleCreateWhiteboard">创建</button>
        </div>
      </div>
    </div>

    <!-- 邀请成员弹窗 -->
    <div v-if="showInviteModal" class="modal-overlay" @click.self="showInviteModal = false">
      <div class="modal">
        <h3>邀请成员</h3>
        <div class="form-group">
          <label>用户名</label>
          <input v-model="inviteUsername" type="text" placeholder="输入用户名" />
        </div>
        <div class="form-group">
          <label>角色</label>
          <select v-model="inviteRole">
            <option value="editor">编辑者</option>
            <option value="viewer">查看者</option>
          </select>
        </div>
        <div v-if="inviteError" class="error-text">{{ inviteError }}</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="showInviteModal = false">取消</button>
          <button class="btn btn-primary" @click="handleInviteMember">邀请</button>
        </div>
      </div>
    </div>
  </div>
</template>
