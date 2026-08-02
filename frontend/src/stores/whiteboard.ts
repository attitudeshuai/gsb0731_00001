import { defineStore } from 'pinia'
import { ref } from 'vue'
import { whiteboardsApi } from '@/services/api'
import type { Whiteboard, CreateWhiteboardRequest } from '@/types'

// 白板 Store
export const useWhiteboardStore = defineStore('whiteboard', () => {
  const whiteboards = ref<Whiteboard[]>([])
  const currentWhiteboard = ref<Whiteboard | null>(null)
  const canvasObjects = ref<Record<string, unknown>[]>([])
  const loading = ref(false)
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  // 获取空间下的白板列表
  async function fetchWhiteboards(spaceId: number): Promise<void> {
    loading.value = true
    try {
      whiteboards.value = await whiteboardsApi.listBySpace(spaceId)
    } finally {
      loading.value = false
    }
  }

  // 获取白板详情
  async function fetchWhiteboard(id: number): Promise<void> {
    loading.value = true
    try {
      currentWhiteboard.value = await whiteboardsApi.get(id)
    } finally {
      loading.value = false
    }
  }

  // 创建白板
  async function createWhiteboard(spaceId: number, data: CreateWhiteboardRequest): Promise<Whiteboard> {
    const newWhiteboard = await whiteboardsApi.create(spaceId, data)
    whiteboards.value.unshift(newWhiteboard)
    return newWhiteboard
  }

  // 保存白板内容（防抖）
  async function saveContent(id: number, content: string): Promise<void> {
    if (saveTimer) {
      clearTimeout(saveTimer)
    }
    return new Promise((resolve, reject) => {
      saveTimer = setTimeout(async () => {
        try {
          const updated = await whiteboardsApi.saveContent(id, { content })
          if (currentWhiteboard.value?.id === id) {
            currentWhiteboard.value = updated
          }
          saveTimer = null
          resolve()
        } catch (error) {
          saveTimer = null
          reject(error)
        }
      }, 1000)
    })
  }

  // 删除白板
  async function deleteWhiteboard(id: number): Promise<void> {
    await whiteboardsApi.delete(id)
    whiteboards.value = whiteboards.value.filter((w) => w.id !== id)
    if (currentWhiteboard.value?.id === id) {
      currentWhiteboard.value = null
    }
  }

  // 设置画布对象
  function setCanvasObjects(objects: Record<string, unknown>[]): void {
    canvasObjects.value = objects
  }

  // 重置当前白板状态
  function resetCurrentWhiteboard(): void {
    currentWhiteboard.value = null
    canvasObjects.value = []
    if (saveTimer) {
      clearTimeout(saveTimer)
    }
  }

  return {
    whiteboards,
    currentWhiteboard,
    canvasObjects,
    loading,
    fetchWhiteboards,
    fetchWhiteboard,
    createWhiteboard,
    saveContent,
    deleteWhiteboard,
    setCanvasObjects,
    resetCurrentWhiteboard
  }
})
