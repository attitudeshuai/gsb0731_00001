<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { http } from '../api/http'
import type { ApiError } from '../api/http'
import { useAuthStore } from '../stores/auth'
import type { Space, SpaceMember, Whiteboard } from '../types'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const spaceId = String(route.params.id)

const space = ref<Space | null>(null)
const boards = ref<Whiteboard[]>([])
const members = ref<SpaceMember[]>([])
const error = ref('')

const showCreateBoard = ref(false)
const newBoardTitle = ref('')
const createBoardError = ref('')

const renameTarget = ref<Whiteboard | null>(null)
const renameTitle = ref('')
const renameError = ref('')

const inviteName = ref('')
const inviteError = ref('')
const inviteMsg = ref('')

function fmtTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString()
}

async function loadAll() {
  error.value = ''
  try {
    const [sp, bds, mbs] = await Promise.all([
      http.get<Space>(`/spaces/${spaceId}`),
      http.get<Whiteboard[]>(`/spaces/${spaceId}/whiteboards`),
      http.get<SpaceMember[]>(`/spaces/${spaceId}/members`),
    ])
    space.value = sp
    boards.value = bds
    members.value = mbs
  } catch (e) {
    error.value = (e as ApiError).message || '加载失败'
  }
}

async function onCreateBoard() {
  createBoardError.value = ''
  if (!newBoardTitle.value.trim()) {
    createBoardError.value = '请输入白板标题'
    return
  }
  try {
    const wb = await http.post<Whiteboard>(`/spaces/${spaceId}/whiteboards`, {
      title: newBoardTitle.value.trim(),
    })
    showCreateBoard.value = false
    newBoardTitle.value = ''
    router.push(`/boards/${wb.id}`)
  } catch (e) {
    createBoardError.value = (e as ApiError).message || '创建失败'
  }
}

function openRename(wb: Whiteboard) {
  renameTarget.value = wb
  renameTitle.value = wb.title
  renameError.value = ''
}

async function onRename() {
  renameError.value = ''
  if (!renameTarget.value) return
  if (!renameTitle.value.trim()) {
    renameError.value = '请输入新标题'
    return
  }
  try {
    await http.put(`/whiteboards/${renameTarget.value.id}`, { title: renameTitle.value.trim() })
    renameTarget.value = null
    await loadAll()
  } catch (e) {
    renameError.value = (e as ApiError).message || '重命名失败'
  }
}

async function onDeleteBoard(wb: Whiteboard) {
  if (!window.confirm(`确定删除白板「${wb.title}」吗？`)) return
  try {
    await http.del(`/whiteboards/${wb.id}`)
    await loadAll()
  } catch (e) {
    window.alert((e as ApiError).message || '删除失败')
  }
}

async function onInvite() {
  inviteError.value = ''
  inviteMsg.value = ''
  if (!inviteName.value.trim()) {
    inviteError.value = '请输入用户名'
    return
  }
  try {
    await http.post(`/spaces/${spaceId}/members`, { username: inviteName.value.trim() })
    inviteName.value = ''
    inviteMsg.value = '邀请成功'
    await loadAll()
  } catch (e) {
    inviteError.value = (e as ApiError).message || '邀请失败'
  }
}

async function onRemoveMember(m: SpaceMember) {
  if (!window.confirm(`确定将成员「${m.username}」移出空间吗？`)) return
  try {
    await http.del(`/spaces/${spaceId}/members/${m.userId}`)
    await loadAll()
  } catch (e) {
    window.alert((e as ApiError).message || '移除失败')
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
  await loadAll()
})
</script>

<template>
  <div class="page">
    <header class="topbar">
      <div class="topbar-left">
        <button class="btn btn-sm" @click="router.push('/spaces')">← 返回</button>
        <span class="brand">{{ space?.name || '空间' }}</span>
      </div>
      <div class="user-area">
        <span v-if="auth.currentUser" class="username">{{ auth.currentUser.username }}</span>
        <button class="btn btn-sm" @click="onLogout">退出登录</button>
      </div>
    </header>

    <main class="content">
      <div v-if="error" class="error-text">{{ error }}</div>

      <section class="section">
        <div class="section-head">
          <h3>白板</h3>
          <button class="btn btn-primary btn-sm" @click="showCreateBoard = true">新建白板</button>
        </div>
        <div v-if="boards.length === 0" class="hint">暂无白板</div>
        <div class="board-list">
          <div v-for="wb in boards" :key="wb.id" class="board-item">
            <div class="board-info" @click="router.push(`/boards/${wb.id}`)">
              <div class="board-title">{{ wb.title }}</div>
              <div class="board-meta">更新于 {{ fmtTime(wb.updatedAt) }}</div>
            </div>
            <div class="board-actions">
              <button class="btn btn-sm" @click="router.push(`/boards/${wb.id}`)">编辑</button>
              <button class="btn btn-sm" @click="openRename(wb)">重命名</button>
              <button class="btn btn-sm btn-danger" @click="onDeleteBoard(wb)">删除</button>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <h3>成员（{{ members.length }}）</h3>
        </div>
        <div class="invite-row">
          <input v-model="inviteName" class="input" placeholder="输入用户名邀请成员" @keyup.enter="onInvite" />
          <button class="btn" @click="onInvite">邀请</button>
        </div>
        <div v-if="inviteError" class="error-text">{{ inviteError }}</div>
        <div v-if="inviteMsg" class="ok-text">{{ inviteMsg }}</div>
        <table class="member-table">
          <thead>
            <tr>
              <th>用户名</th>
              <th>邮箱</th>
              <th>角色</th>
              <th>加入时间</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in members" :key="m.userId">
              <td>{{ m.username }}</td>
              <td>{{ m.email }}</td>
              <td>
                <span class="role-tag" :class="{ owner: m.role === 'OWNER' }">
                  {{ m.role === 'OWNER' ? '所有者' : '成员' }}
                </span>
              </td>
              <td>{{ fmtTime(m.joinedAt) }}</td>
              <td>
                <button
                  v-if="m.role !== 'OWNER'"
                  class="btn btn-sm btn-danger"
                  @click="onRemoveMember(m)"
                >
                  移除
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </main>

    <div v-if="showCreateBoard" class="modal-mask" @click.self="showCreateBoard = false">
      <div class="modal">
        <h3>新建白板</h3>
        <div class="form-item">
          <label>白板标题</label>
          <input v-model="newBoardTitle" class="input" placeholder="例如：需求梳理" @keyup.enter="onCreateBoard" />
        </div>
        <div v-if="createBoardError" class="error-text">{{ createBoardError }}</div>
        <div class="modal-footer">
          <button class="btn" @click="showCreateBoard = false">取消</button>
          <button class="btn btn-primary" @click="onCreateBoard">创建</button>
        </div>
      </div>
    </div>

    <div v-if="renameTarget" class="modal-mask" @click.self="renameTarget = null">
      <div class="modal">
        <h3>重命名白板</h3>
        <div class="form-item">
          <label>新标题</label>
          <input v-model="renameTitle" class="input" @keyup.enter="onRename" />
        </div>
        <div v-if="renameError" class="error-text">{{ renameError }}</div>
        <div class="modal-footer">
          <button class="btn" @click="renameTarget = null">取消</button>
          <button class="btn btn-primary" @click="onRename">保存</button>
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

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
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
  max-width: 1000px;
  width: 100%;
  margin: 0 auto;
}

.section {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px;
  margin-bottom: 20px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.section-head h3 {
  margin: 0;
  font-size: 15px;
}

.hint {
  color: var(--text-secondary);
  padding: 20px 0;
  text-align: center;
}

.board-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.board-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 14px;
}

.board-info {
  cursor: pointer;
  flex: 1;
  min-width: 0;
}

.board-title {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.board-meta {
  color: var(--text-secondary);
  font-size: 12px;
  margin-top: 2px;
}

.board-actions {
  display: flex;
  gap: 8px;
}

.invite-row {
  display: flex;
  gap: 8px;
  max-width: 420px;
  margin-bottom: 12px;
}

.ok-text {
  color: #16a34a;
  font-size: 13px;
  margin-bottom: 8px;
}

.member-table {
  width: 100%;
  border-collapse: collapse;
}

.member-table th,
.member-table td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
}

.member-table th {
  color: var(--text-secondary);
  font-weight: 500;
}

.role-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: #f1f5f9;
  font-size: 12px;
}

.role-tag.owner {
  background: #dbeafe;
  color: #1d4ed8;
}
</style>
