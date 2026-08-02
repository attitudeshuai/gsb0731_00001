<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import TopNav from '@/components/TopNav.vue'
import { useSpaceStore } from '@/stores/space'
import { useAuthStore } from '@/stores/auth'

const store = useSpaceStore()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const spaceId = Number(route.params.id)
const showBoard = ref(false)
const boardTitle = ref('')
const inviteName = ref('')
const inviteError = ref('')
const tab = ref<'boards' | 'members'>('boards')

onMounted(async () => {
  await store.fetchSpace(spaceId)
  await store.fetchBoards(spaceId)
})

watch(() => route.params.id, async (newId) => {
  if (newId) {
    await store.fetchSpace(Number(newId))
    await store.fetchBoards(Number(newId))
  }
})

async function createBoard() {
  if (!boardTitle.value.trim()) return
  const board = await store.createBoard(spaceId, boardTitle.value.trim())
  showBoard.value = false
  boardTitle.value = ''
  router.push(`/spaces/${spaceId}/whiteboards/${board.id}`)
}

async function invite() {
  inviteError.value = ''
  try {
    await store.inviteMember(spaceId, { usernameOrEmail: inviteName.value })
    inviteName.value = ''
  } catch (e: any) {
    inviteError.value = e.message
  }
}

async function removeMember(userId: number) {
  if (confirm('Remove this member?')) {
    await store.removeMember(spaceId, userId)
  }
}

async function deleteBoard(boardId: number) {
  if (confirm('Delete this whiteboard? This cannot be undone.')) {
    await store.deleteBoard(spaceId, boardId)
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString()
}

function isOwner() {
  return store.currentSpace?.ownerId === auth.user?.id
}
</script>

<template>
  <div class="page">
    <TopNav />
    <main v-if="store.currentSpace" class="content">
      <div class="head">
        <div>
          <RouterLink to="/" class="back">&larr; Spaces</RouterLink>
          <h1>{{ store.currentSpace.name }}</h1>
          <p class="muted">{{ store.currentSpace.description || 'No description' }}</p>
        </div>
        <div class="tabs">
          <button :class="{ active: tab === 'boards' }" class="tab" @click="tab = 'boards'">Whiteboards</button>
          <button :class="{ active: tab === 'members' }" class="tab" @click="tab = 'members'">Members</button>
        </div>
      </div>

      <section v-if="tab === 'boards'">
        <div class="section-head">
          <h2>Whiteboards</h2>
          <button class="btn" @click="showBoard = true">+ New whiteboard</button>
        </div>

        <div class="board-grid">
          <article v-for="b in store.boards" :key="b.id" class="card board-card"
                   @click="router.push(`/spaces/${spaceId}/whiteboards/${b.id}`)">
            <div class="thumb">
              <img v-if="b.thumbnail" :src="b.thumbnail" alt="thumbnail" />
              <div v-else class="thumb-placeholder">No preview</div>
            </div>
            <div class="board-info">
              <h3>{{ b.title }}</h3>
              <span class="muted small">v{{ b.version }} · {{ formatDate(b.updatedAt) }}</span>
            </div>
            <button class="btn-ghost danger" @click.stop="deleteBoard(b.id)" title="Delete">🗑</button>
          </article>
          <div v-if="store.boards.length === 0" class="empty muted">
            No whiteboards yet. Create one to start drawing.
          </div>
        </div>
      </section>

      <section v-if="tab === 'members'">
        <div class="section-head">
          <h2>Members</h2>
        </div>
        <div v-if="isOwner()" class="invite card">
          <input class="input" v-model="inviteName" placeholder="Invite by username or email" />
          <button class="btn" @click="invite">Invite</button>
        </div>
        <p v-if="inviteError" class="error">{{ inviteError }}</p>
        <ul class="member-list">
          <li v-for="m in store.currentSpace.members" :key="m.id" class="member card">
            <span class="avatar" :style="{ background: m.avatarColor }">
              {{ m.displayName.charAt(0).toUpperCase() }}
            </span>
            <div class="member-info">
              <strong>{{ m.displayName }}</strong>
              <span class="muted small">@{{ m.username }} · {{ m.role }}</span>
            </div>
            <button v-if="isOwner() && m.userId !== auth.user?.id" class="btn-ghost" @click="removeMember(m.userId)">Remove</button>
          </li>
        </ul>
      </section>
    </main>

    <div v-if="showBoard" class="modal-backdrop" @click.self="showBoard = false">
      <div class="card modal">
        <h2>New whiteboard</h2>
        <label>Title</label>
        <input class="input" v-model="boardTitle" placeholder="Untitled whiteboard" @keyup.enter="createBoard" />
        <div class="modal-actions">
          <button class="btn btn-secondary" @click="showBoard = false">Cancel</button>
          <button class="btn" @click="createBoard" :disabled="!boardTitle.trim()">Create</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.content { max-width: 1100px; margin: 0 auto; padding: 24px; }
.head { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 24px; flex-wrap: wrap; gap: 16px; }
.back { color: var(--muted); text-decoration: none; font-size: 14px; }
.back:hover { color: var(--primary); }
h1 { margin: 8px 0 4px; }
.muted { color: var(--muted); font-size: 14px; }
.small { font-size: 12px; }
.tabs { display: flex; gap: 4px; background: #fff; border: 1px solid var(--border); border-radius: 8px; padding: 4px; }
.tab { border: none; background: transparent; padding: 8px 16px; border-radius: 6px; font-size: 14px; color: var(--muted); }
.tab.active { background: var(--primary); color: #fff; }
.section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.section-head h2 { font-size: 18px; margin: 0; }

.board-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
.board-card { cursor: pointer; overflow: hidden; position: relative; }
.board-card:hover { box-shadow: 0 6px 16px rgba(0,0,0,0.08); }
.thumb { height: 140px; background: #f0f2f5; display: flex; align-items: center; justify-content: center; }
.thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-placeholder { color: var(--muted); font-size: 13px; }
.board-info { padding: 12px; }
.board-info h3 { margin: 0 0 4px; font-size: 15px; }
.board-card .danger { position: absolute; top: 8px; right: 8px; background: rgba(255,255,255,0.9); }

.invite { display: flex; gap: 8px; padding: 12px; margin-bottom: 16px; }
.member-list { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.member { display: flex; align-items: center; gap: 12px; padding: 12px 16px; }
.avatar { width: 36px; height: 36px; border-radius: 50%; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.member-info { display: flex; flex-direction: column; flex: 1; }
.empty { padding: 40px; text-align: center; grid-column: 1 / -1; }
.error { color: var(--danger); font-size: 13px; }

.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal { width: 380px; padding: 24px; display: flex; flex-direction: column; gap: 8px; }
.modal h2 { margin: 0 0 8px; }
.modal label { font-size: 13px; font-weight: 500; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
</style>
