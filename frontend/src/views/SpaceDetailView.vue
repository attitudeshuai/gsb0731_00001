<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import { spaceApi, whiteboardApi, authApi } from '@/api'
import type { SpaceView, WhiteboardView, MemberView, UserView } from '@/types'
import { useAuthStore } from '@/stores/auth'
import { errMessage, formatLocal, initials } from '@/utils/format'

const props = defineProps<{ spaceId: string }>()
const router = useRouter()
const auth = useAuthStore()
const id = computed(() => Number(props.spaceId))

const space = ref<SpaceView | null>(null)
const whiteboards = ref<WhiteboardView[]>([])
const members = ref<MemberView[]>([])
const error = ref('')

const isOwner = computed(() => space.value?.role === 'OWNER')

// New whiteboard
const newTitle = ref('')

// Member invite
const searchQuery = ref('')
const searchResults = ref<UserView[]>([])
const inviteRole = ref('EDITOR')

async function loadAll() {
  error.value = ''
  try {
    space.value = await spaceApi.get(id.value)
    whiteboards.value = await whiteboardApi.listInSpace(id.value)
    members.value = await spaceApi.listMembers(id.value)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function createWhiteboard() {
  if (!newTitle.value.trim()) return
  try {
    const wb = await whiteboardApi.create(id.value, { title: newTitle.value.trim() })
    newTitle.value = ''
    router.push(`/whiteboards/${wb.id}`)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function removeWhiteboard(wb: WhiteboardView) {
  if (!confirm(`删除白板「${wb.title}」？`)) return
  try {
    await whiteboardApi.remove(wb.id)
    whiteboards.value = whiteboards.value.filter((w) => w.id !== wb.id)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function doSearch() {
  if (!searchQuery.value.trim()) {
    searchResults.value = []
    return
  }
  try {
    searchResults.value = await authApi.searchUsers(searchQuery.value.trim())
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function invite(user: UserView) {
  try {
    await spaceApi.invite(id.value, { userId: user.id, role: inviteRole.value })
    searchResults.value = []
    searchQuery.value = ''
    members.value = await spaceApi.listMembers(id.value)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function changeRole(m: MemberView, role: string) {
  try {
    await spaceApi.updateMember(id.value, m.userId, role)
    members.value = await spaceApi.listMembers(id.value)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function removeMember(m: MemberView) {
  if (!confirm(`移除成员 ${m.displayName}？`)) return
  try {
    await spaceApi.removeMember(id.value, m.userId)
    members.value = await spaceApi.listMembers(id.value)
  } catch (e) {
    error.value = errMessage(e)
  }
}

onMounted(loadAll)
</script>

<template>
  <AppHeader />
  <div class="container" v-if="space">
    <div class="row">
      <button class="secondary" @click="router.push('/spaces')">← 返回</button>
      <h2>{{ space.name }}</h2>
      <span class="muted">{{ space.description }}</span>
    </div>
    <p v-if="error" class="error-text">{{ error }}</p>

    <div class="layout">
      <!-- Whiteboards -->
      <section class="card panel">
        <div class="row">
          <h3>白板列表</h3>
          <div class="spacer" />
        </div>
        <div class="row create-row">
          <input v-model="newTitle" placeholder="新白板标题…" @keyup.enter="createWhiteboard" />
          <button @click="createWhiteboard">+ 新建</button>
        </div>
        <ul class="wb-list">
          <li v-for="wb in whiteboards" :key="wb.id" class="wb-item">
            <div class="wb-info" @click="router.push(`/whiteboards/${wb.id}`)">
              <strong>{{ wb.title }}</strong>
              <span class="muted small">更新于 {{ formatLocal(wb.updatedAt) }}</span>
            </div>
            <button class="secondary" @click="router.push(`/whiteboards/${wb.id}`)">打开</button>
            <button class="danger" @click="removeWhiteboard(wb)">删除</button>
          </li>
        </ul>
        <p v-if="whiteboards.length === 0" class="muted">还没有白板，创建一个开始协作。</p>
      </section>

      <!-- Members -->
      <section class="card panel">
        <h3>空间成员</h3>
        <ul class="member-list">
          <li v-for="m in members" :key="m.id" class="member-item">
            <span class="avatar" :style="{ background: m.avatarColor }">{{ initials(m.displayName) }}</span>
            <div class="member-info">
              <strong>{{ m.displayName }}</strong>
              <span class="muted small">@{{ m.username }}</span>
            </div>
            <div class="spacer" />
            <select v-if="isOwner && m.role !== 'OWNER'" :value="m.role"
                    @change="changeRole(m, ($event.target as HTMLSelectElement).value)" class="role-select">
              <option value="EDITOR">编辑者</option>
              <option value="VIEWER">查看者</option>
            </select>
            <span v-else class="role-badge">{{ m.role }}</span>
            <button v-if="isOwner && m.role !== 'OWNER'" class="danger small-btn" @click="removeMember(m)">移除</button>
          </li>
        </ul>

        <div v-if="isOwner" class="invite-box">
          <h4>邀请成员</h4>
          <div class="row">
            <input v-model="searchQuery" placeholder="搜索用户名/昵称…" @keyup.enter="doSearch" />
            <button class="secondary" @click="doSearch">搜索</button>
          </div>
          <div class="row">
            <label class="muted small">角色：</label>
            <select v-model="inviteRole" class="role-select">
              <option value="EDITOR">编辑者</option>
              <option value="VIEWER">查看者</option>
            </select>
          </div>
          <ul class="search-results">
            <li v-for="u in searchResults" :key="u.id" class="member-item">
              <span class="avatar" :style="{ background: u.avatarColor }">{{ initials(u.displayName) }}</span>
              <div class="member-info">
                <strong>{{ u.displayName }}</strong>
                <span class="muted small">@{{ u.username }}</span>
              </div>
              <div class="spacer" />
              <button class="small-btn" @click="invite(u)">邀请</button>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 20px;
  margin-top: 20px;
}
.panel { padding: 18px; }
.create-row { margin: 12px 0; }
.wb-list, .member-list, .search-results { list-style: none; padding: 0; margin: 0; }
.wb-item, .member-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 0; border-bottom: 1px solid var(--border);
}
.wb-info { flex: 1; display: flex; flex-direction: column; cursor: pointer; }
.member-info { display: flex; flex-direction: column; }
.small { font-size: 12px; }
.small-btn { padding: 5px 10px; font-size: 13px; }
.role-select { width: auto; }
.role-badge {
  font-size: 12px; padding: 4px 8px; background: #eef0f4; border-radius: 12px; color: var(--muted);
}
.invite-box { margin-top: 18px; padding-top: 12px; border-top: 1px dashed var(--border); }
.invite-box h4 { margin: 0 0 10px; }
.invite-box .row { margin-bottom: 8px; }
@media (max-width: 860px) {
  .layout { grid-template-columns: 1fr; }
}
</style>
