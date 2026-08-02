<script setup lang="ts">
import type { CanvasObjectPayload } from '@/composables/useWhiteboardCanvas'

defineProps<{
  objects: CanvasObjectPayload[]
}>()

const emit = defineEmits<{
  (e: 'bring-forward', objectId: string): void
  (e: 'send-backward', objectId: string): void
  (e: 'toggle-lock', objectId: string): void
  (e: 'toggle-visibility', objectId: string): void
  (e: 'delete', objectId: string): void
}>()
</script>

<template>
  <aside class="layers card">
    <h3>Layers</h3>
    <div class="layer-list">
      <div v-if="objects.length === 0" class="empty">No objects yet</div>
      <div v-for="obj in [...objects].reverse()" :key="obj.objectId" class="layer-item">
        <span class="type-badge">{{ obj.objectType }}</span>
        <span class="obj-id" :title="obj.objectId">{{ obj.objectId.slice(0, 8) }}</span>
        <div class="actions">
          <button title="Toggle visibility" @click="emit('toggle-visibility', obj.objectId)">
            {{ obj.visible ? '👁' : '🚫' }}
          </button>
          <button title="Toggle lock" @click="emit('toggle-lock', obj.objectId)">
            {{ obj.locked ? '🔒' : '🔓' }}
          </button>
          <button title="Bring forward" @click="emit('bring-forward', obj.objectId)">⬆</button>
          <button title="Send backward" @click="emit('send-backward', obj.objectId)">⬇</button>
          <button title="Delete" class="danger" @click="emit('delete', obj.objectId)">🗑</button>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.layers { width: 260px; padding: 12px; display: flex; flex-direction: column; max-height: 100%; }
h3 { margin: 0 0 12px; font-size: 14px; }
.layer-list { display: flex; flex-direction: column; gap: 4px; overflow-y: auto; }
.empty { color: var(--muted); font-size: 13px; padding: 12px 0; text-align: center; }
.layer-item {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 8px; border-radius: 6px; font-size: 12px;
}
.layer-item:hover { background: #f3f4f6; }
.type-badge {
  background: #eef2ff; color: var(--primary);
  padding: 2px 6px; border-radius: 4px; font-size: 11px; text-transform: uppercase;
}
.obj-id { color: var(--muted); font-family: monospace; flex: 1; }
.actions { display: flex; gap: 2px; }
.actions button {
  border: none; background: transparent; cursor: pointer; padding: 2px 4px;
  border-radius: 4px; font-size: 13px;
}
.actions button:hover { background: #e5e7eb; }
.actions .danger:hover { background: #fee2e2; }
</style>
