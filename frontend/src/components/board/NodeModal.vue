<script setup lang="ts">
import { useBoardStore } from '../../stores/board'
import { saveNodeModal } from '../../board/mindmap'

const store = useBoardStore()
</script>

<template>
  <div v-if="store.nodeModal.visible" class="modal-mask" @click.self="store.nodeModal.visible = false">
    <div class="modal">
      <h3>编辑节点</h3>
      <div class="form-item">
        <label>文本</label>
        <input v-model="store.nodeModal.content" class="input" @keyup.enter="saveNodeModal" />
      </div>
      <div class="form-item">
        <label>填充色</label>
        <input type="color" v-model="store.nodeModal.fill" class="color-input" />
      </div>
      <div class="form-item">
        <label>边框色</label>
        <input type="color" v-model="store.nodeModal.stroke" class="color-input" />
      </div>
      <div class="form-item">
        <label>字号</label>
        <input type="number" min="10" max="48" v-model.number="store.nodeModal.fontSize" class="input" />
      </div>
      <div class="modal-footer">
        <button class="btn" @click="store.nodeModal.visible = false">取消</button>
        <button class="btn btn-primary" @click="saveNodeModal">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.color-input {
  width: 60px;
  height: 28px;
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 0;
  background: #fff;
}
</style>
