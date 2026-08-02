<script setup lang="ts">
defineProps<{
  users: { userId: number; username: string; color: string }[]
}>()
</script>

<template>
  <div class="online-users">
    <div class="avatars">
      <div v-for="u in users" :key="u.userId" class="avatar" :style="{ background: u.color }" :title="u.username">
        {{ u.username.charAt(0).toUpperCase() }}
      </div>
    </div>
    <span class="count">{{ users.length }} online</span>
  </div>
</template>

<style scoped>
.online-users { display: flex; align-items: center; gap: 8px; }
.avatars { display: flex; }
.avatar {
  width: 30px; height: 30px; border-radius: 50%;
  color: #fff; display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 600;
  border: 2px solid #fff; margin-left: -8px;
}
.avatar:first-child { margin-left: 0; }
.count { font-size: 12px; color: var(--muted); }
</style>
