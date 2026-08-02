<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import TopNav from '@/components/TopNav.vue'
import { useSpaceStore } from '@/stores/space'

const store = useSpaceStore()
const router = useRouter()

const showCreate = ref(false)
const name = ref('')
const description = ref('')
const search = ref('')
const error = ref('')

onMounted(() => {
  store.fetchSpaces()
})

async function createSpace() {
  error.value = ''
  try {
    const space = await store.createSpace({ name: name.value, description: description.value })
    showCreate.value = false
    name.value = ''
    description.value = ''
    router.push(`/spaces/${space.id}`)
  } catch (e: any) {
    error.value = e.message
  }
}

async function doSearch() {
  await store.fetchSpaces(search.value)
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString()
}
</script>

<template>
  <div class="page">
    <TopNav />
    <main class="content">
      <div class="header">
        <div>
          <h1>Your spaces</h1>
          <p class="muted">Create a space to organize whiteboards and invite collaborators.</p>
        </div>
        <div class="actions">
          <div class="search">
            <input class="input" v-model="search" placeholder="Search spaces..." @keyup.enter="doSearch" />
          </div>
          <button class="btn" @click="showCreate = true">+ New space</button>
        </div>
      </div>

      <div v-if="store.loading" class="muted">Loading...</div>

      <div v-else class="grid">
        <article v-for="s in store.spaces" :key="s.id" class="card space-card" @click="router.push(`/spaces/${s.id}`)">
          <h3>{{ s.name }}</h3>
          <p class="desc">{{ s.description || 'No description' }}</p>
          <div class="meta">
            <span>Updated {{ formatDate(s.updatedAt) }}</span>
          </div>
        </article>
        <div v-if="store.spaces.length === 0" class="empty">
          No spaces yet. Create your first one to get started.
        </div>
      </div>
    </main>

    <div v-if="showCreate" class="modal-backdrop" @click.self="showCreate = false">
      <div class="card modal">
        <h2>New space</h2>
        <label>Name</label>
        <input class="input" v-model="name" placeholder="e.g. Product design" />
        <label>Description</label>
        <textarea class="input" v-model="description" rows="3" placeholder="What is this space for?"></textarea>
        <p v-if="error" class="error">{{ error }}</p>
        <div class="modal-actions">
          <button class="btn-secondary btn" @click="showCreate = false">Cancel</button>
          <button class="btn" @click="createSpace" :disabled="!name.trim()">Create</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page { min-height: 100vh; }
.content { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }
.header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 24px; gap: 16px; flex-wrap: wrap; }
h1 { margin: 0 0 4px; font-size: 28px; }
.muted { color: var(--muted); font-size: 14px; }
.actions { display: flex; gap: 12px; }
.search { width: 240px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.space-card { padding: 20px; cursor: pointer; transition: transform 0.15s, box-shadow 0.15s; }
.space-card:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(0,0,0,0.08); }
.space-card h3 { margin: 0 0 8px; }
.desc { color: var(--muted); font-size: 14px; min-height: 40px; margin: 0 0 12px; }
.meta { font-size: 12px; color: var(--muted); }
.empty { grid-column: 1 / -1; text-align: center; padding: 48px; color: var(--muted); }

.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 100;
}
.modal { width: 420px; padding: 24px; display: flex; flex-direction: column; gap: 8px; }
.modal h2 { margin: 0 0 8px; }
.modal label { font-size: 13px; font-weight: 500; margin-top: 8px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.error { color: var(--danger); font-size: 13px; }
</style>
