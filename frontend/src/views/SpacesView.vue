<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import { spaceApi } from '@/api'
import type { SpaceView } from '@/types'
import { errMessage, formatLocal } from '@/utils/format'

const router = useRouter()
const spaces = ref<SpaceView[]>([])
const search = ref('')
const loading = ref(false)
const error = ref('')

const showCreate = ref(false)
const newName = ref('')
const newDesc = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    spaces.value = await spaceApi.list(search.value.trim() || undefined)
  } catch (e) {
    error.value = errMessage(e)
  } finally {
    loading.value = false
  }
}

async function create() {
  if (!newName.value.trim()) return
  try {
    const s = await spaceApi.create({ name: newName.value.trim(), description: newDesc.value.trim() })
    showCreate.value = false
    newName.value = ''
    newDesc.value = ''
    router.push(`/spaces/${s.id}`)
  } catch (e) {
    error.value = errMessage(e)
  }
}

async function remove(space: SpaceView) {
  if (!confirm(`确定删除空间「${space.name}」？此操作不可撤销。`)) return
  try {
    await spaceApi.remove(space.id)
    await load()
  } catch (e) {
    error.value = errMessage(e)
  }
}

onMounted(load)
</script>

<template>
  <AppHeader />
  <div class="container">
    <div class="row header-row">
      <h2>我的白板空间</h2>
      <div class="spacer" />
      <input v-model="search" class="search" placeholder="搜索空间名称…" @keyup.enter="load" />
      <button class="secondary" @click="load">搜索</button>
      <button @click="showCreate = true">+ 新建空间</button>
    </div>

    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-if="loading" class="muted">加载中…</p>

    <div class="grid">
      <div v-for="s in spaces" :key="s.id" class="card space-card">
        <div class="space-body" @click="router.push(`/spaces/${s.id}`)">
          <h3>{{ s.name }}</h3>
          <p class="muted desc">{{ s.description || '暂无描述' }}</p>
          <p class="muted small">角色：{{ s.role }} · 更新于 {{ formatLocal(s.updatedAt) }}</p>
        </div>
        <div class="row space-actions">
          <button class="secondary" @click="router.push(`/spaces/${s.id}`)">打开</button>
          <button v-if="s.role === 'OWNER'" class="danger" @click="remove(s)">删除</button>
        </div>
      </div>
    </div>

    <p v-if="!loading && spaces.length === 0" class="muted empty">还没有空间，点击右上角「新建空间」开始吧。</p>

    <!-- Create dialog -->
    <div v-if="showCreate" class="modal-mask" @click.self="showCreate = false">
      <div class="card modal">
        <h3>新建白板空间</h3>
        <label>空间名称</label>
        <input v-model="newName" placeholder="例如：产品设计团队" />
        <label>描述（可选）</label>
        <textarea v-model="newDesc" rows="3" placeholder="空间用途简介" />
        <div class="row modal-actions">
          <div class="spacer" />
          <button class="secondary" @click="showCreate = false">取消</button>
          <button @click="create">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.header-row { margin-bottom: 20px; }
.search { width: 220px; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.space-card { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.space-body { cursor: pointer; }
.space-body h3 { margin: 0 0 6px; }
.desc { min-height: 38px; }
.small { font-size: 12px; }
.space-actions { justify-content: flex-end; }
.empty { margin-top: 40px; text-align: center; }
.modal-mask {
  position: fixed; inset: 0; background: rgba(0,0,0,0.35);
  display: flex; align-items: center; justify-content: center;
}
.modal { width: 400px; padding: 24px; display: flex; flex-direction: column; gap: 8px; }
.modal label { font-size: 13px; font-weight: 600; margin-top: 8px; }
.modal-actions { margin-top: 16px; }
</style>
