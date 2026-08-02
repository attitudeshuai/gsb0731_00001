<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { MindmapNode } from '@/types'
import { mindmapApi } from '@/services/api'
import { useWhiteboardStore } from '@/stores/whiteboard'

interface TreeNode extends MindmapNode {
  children: TreeNode[]
  depth: number
  x: number
  y: number
}

const whiteboardStore = useWhiteboardStore()

const nodes = ref<MindmapNode[]>([])
const selectedNodeId = ref<string>('')
const loading = ref(false)
let persistTimer: ReturnType<typeof setTimeout> | null = null

// 构建树形结构
function buildTree(): TreeNode | null {
  const map = new Map<string, TreeNode>()
  nodes.value.forEach((n) => {
    map.set(n.id, { ...n, children: [], depth: 0, x: 0, y: 0 })
  })

  let root: TreeNode | null = null
  map.forEach((node) => {
    if (node.parentId === null) {
      root = node
    } else {
      const parent = map.get(node.parentId)
      if (parent) {
        parent.children.push(node)
      }
    }
  })
  return root
}

// 自动树形布局：递归计算位置
function layoutTree(): void {
  const root = buildTree()
  if (!root) return

  const nodeSpacing = 60
  const startX = 80

  let counter = 0
  function calculatePositions(node: TreeNode, depth: number): number {
    node.depth = depth
    if (node.collapsed || node.children.length === 0) {
      node.y = counter * nodeSpacing + 40
      counter++
      return node.y
    }
    const childPositions: number[] = []
    node.children.forEach((child) => {
      childPositions.push(calculatePositions(child, depth + 1))
    })
    const minY = Math.min(...childPositions)
    const maxY = Math.max(...childPositions)
    node.y = (minY + maxY) / 2
    return node.y
  }

  calculatePositions(root, 0)

  function assignX(node: TreeNode): void {
    node.x = startX + node.depth * 180
    if (!node.collapsed) {
      node.children.forEach(assignX)
    }
  }
  assignX(root)

  // 更新原节点位置
  function updatePositions(node: TreeNode): void {
    const original = nodes.value.find((n) => n.id === node.id)
    if (original) {
      original.x = node.x
      original.y = node.y
    }
    if (!node.collapsed) {
      node.children.forEach(updatePositions)
    }
  }
  updatePositions(root)
}

const treeRoot = computed(() => buildTree())

// 加载思维导图节点
async function loadNodes(): Promise<void> {
  const whiteboardId = whiteboardStore.currentWhiteboard?.id
  if (!whiteboardId) return
  loading.value = true
  try {
    let list = await mindmapApi.list(whiteboardId)
    if (list.length === 0) {
      const root = await mindmapApi.create(whiteboardId, {
        parentId: null,
        text: '中心主题',
        color: '#3b82f6',
        x: 0,
        y: 0,
        collapsed: false
      })
      list = [root]
    }
    nodes.value = list
    const root = list.find((n) => n.parentId === null)
    if (root) selectedNodeId.value = root.id
    layoutTree()
  } catch {
    // 忽略加载错误
  } finally {
    loading.value = false
  }
}

// 添加子节点
function addChild(parentId: string): void {
  const whiteboardId = whiteboardStore.currentWhiteboard?.id
  if (!whiteboardId) return
  const parent = nodes.value.find((n) => n.id === parentId)
  if (!parent) return
  parent.collapsed = false
  void mindmapApi
    .create(whiteboardId, {
      parentId,
      text: '新节点',
      color: generateColor(),
      x: 0,
      y: 0,
      collapsed: false
    })
    .then((newNode) => {
      nodes.value.push(newNode)
      selectedNodeId.value = newNode.id
      layoutTree()
    })
}

// 添加兄弟节点
function addSibling(nodeId: string): void {
  const whiteboardId = whiteboardStore.currentWhiteboard?.id
  if (!whiteboardId) return
  const node = nodes.value.find((n) => n.id === nodeId)
  if (!node || node.parentId === null) return
  void mindmapApi
    .create(whiteboardId, {
      parentId: node.parentId,
      text: '新节点',
      color: generateColor(),
      x: 0,
      y: 0,
      collapsed: false
    })
    .then((newNode) => {
      nodes.value.push(newNode)
      selectedNodeId.value = newNode.id
      layoutTree()
    })
}

// 删除节点
function deleteNode(nodeId: string): void {
  const node = nodes.value.find((n) => n.id === nodeId)
  if (!node || node.parentId === null) return
  function collectDescendants(id: string, acc: string[]): string[] {
    acc.push(id)
    nodes.value.filter((n) => n.parentId === id).forEach((c) => collectDescendants(c.id, acc))
    return acc
  }
  const toDelete = collectDescendants(nodeId, [])
  void mindmapApi.delete(nodeId).then(() => {
    nodes.value = nodes.value.filter((n) => !toDelete.includes(n.id))
    const root = nodes.value.find((n) => n.parentId === null)
    selectedNodeId.value = root?.id ?? ''
    layoutTree()
  })
}

// 折叠/展开
function toggleCollapse(nodeId: string): void {
  const node = nodes.value.find((n) => n.id === nodeId)
  if (node) {
    node.collapsed = !node.collapsed
    layoutTree()
    void persistNode(node.id)
  }
}

// 更新节点文本
function updateNodeText(nodeId: string, text: string): void {
  const node = nodes.value.find((n) => n.id === nodeId)
  if (node) {
    node.text = text
    schedulePersist(nodeId)
  }
}

// 更新节点颜色
function updateNodeColor(nodeId: string, color: string): void {
  const node = nodes.value.find((n) => n.id === nodeId)
  if (node) {
    node.color = color
    void persistNode(node.id)
  }
}

// 防抖持久化节点
function schedulePersist(nodeId: string): void {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    void persistNode(nodeId)
  }, 400)
}

// 持久化节点到后端（发送完整文本/颜色/折叠状态，避免部分覆盖丢失字段）
async function persistNode(nodeId: string): Promise<void> {
  const node = nodes.value.find((n) => n.id === nodeId)
  if (!node) return
  try {
    await mindmapApi.update(nodeId, {
      text: node.text,
      color: node.color,
      collapsed: node.collapsed
    })
  } catch {
    // 忽略保存错误
  }
}

function generateColor(): string {
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899']
  return colors[Math.floor(Math.random() * colors.length)]
}

// 递归渲染树节点
function flattenNodes(node: TreeNode | null, acc: TreeNode[] = []): TreeNode[] {
  if (!node) return acc
  acc.push(node)
  if (!node.collapsed) {
    node.children.forEach((c) => flattenNodes(c, acc))
  }
  return acc
}

const flatNodes = computed(() => flattenNodes(treeRoot.value))
const selectedNode = computed(() => nodes.value.find((n) => n.id === selectedNodeId.value))

onMounted(() => {
  void loadNodes()
})

onUnmounted(() => {
  if (persistTimer) clearTimeout(persistTimer)
})
</script>

<template>
  <div class="panel mindmap-panel">
    <h3 class="panel-title">思维导图</h3>
    <div v-if="loading" class="panel-empty">加载中...</div>
    <div v-else class="mindmap-tree">
      <div
        v-for="node in flatNodes"
        :key="node.id"
        class="mindmap-node-row"
        :style="{ paddingLeft: `${node.depth * 16}px` }"
        @click="selectedNodeId = node.id"
      >
        <span
          v-if="node.children.length > 0"
          class="expand-toggle"
          @click.stop="toggleCollapse(node.id)"
        >
          {{ node.collapsed ? '▶' : '▼' }}
        </span>
        <span v-else class="expand-placeholder"></span>
        <span
          class="mindmap-node-label"
          :class="{ selected: selectedNodeId === node.id }"
          :style="{ borderColor: node.color }"
        >
          {{ node.text }}
        </span>
      </div>
    </div>

    <div v-if="selectedNode" class="node-editor">
      <div class="form-group">
        <label>节点文本</label>
        <input
          :value="selectedNode.text"
          type="text"
          @input="updateNodeText(selectedNode.id, ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="form-group">
        <label>节点颜色</label>
        <input
          :value="selectedNode.color"
          type="color"
          @input="updateNodeColor(selectedNode.id, ($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="node-actions">
        <button class="btn btn-secondary btn-sm" @click="addChild(selectedNode.id)">+ 子节点</button>
        <button
          v-if="selectedNode.parentId !== null"
          class="btn btn-secondary btn-sm"
          @click="addSibling(selectedNode.id)"
        >
          + 兄弟节点
        </button>
        <button
          v-if="selectedNode.parentId !== null"
          class="btn btn-danger btn-sm"
          @click="deleteNode(selectedNode.id)"
        >
          删除
        </button>
      </div>
    </div>
  </div>
</template>
