import { defineStore } from 'pinia'
import { ref } from 'vue'
import { spacesApi } from '@/services/api'
import type { WhiteboardSpace, SpaceMember, CreateSpaceRequest, InviteMemberRequest } from '@/types'

// 白板空间 Store
export const useSpacesStore = defineStore('spaces', () => {
  const spaces = ref<WhiteboardSpace[]>([])
  const currentSpace = ref<WhiteboardSpace | null>(null)
  const members = ref<SpaceMember[]>([])
  const loading = ref(false)

  // 获取空间列表
  async function fetchSpaces(): Promise<void> {
    loading.value = true
    try {
      spaces.value = await spacesApi.list()
    } finally {
      loading.value = false
    }
  }

  // 获取空间详情
  async function fetchSpace(id: number): Promise<void> {
    loading.value = true
    try {
      currentSpace.value = await spacesApi.get(id)
    } finally {
      loading.value = false
    }
  }

  // 创建空间
  async function createSpace(data: CreateSpaceRequest): Promise<WhiteboardSpace> {
    const newSpace = await spacesApi.create(data)
    spaces.value.unshift(newSpace)
    return newSpace
  }

  // 更新空间
  async function updateSpace(id: number, data: Partial<CreateSpaceRequest>): Promise<void> {
    const updated = await spacesApi.update(id, data)
    const index = spaces.value.findIndex((s) => s.id === id)
    if (index !== -1) {
      spaces.value[index] = updated
    }
    if (currentSpace.value?.id === id) {
      currentSpace.value = updated
    }
  }

  // 删除空间
  async function deleteSpace(id: number): Promise<void> {
    await spacesApi.delete(id)
    spaces.value = spaces.value.filter((s) => s.id !== id)
    if (currentSpace.value?.id === id) {
      currentSpace.value = null
    }
  }

  // 获取成员列表
  async function fetchMembers(spaceId: number): Promise<void> {
    members.value = await spacesApi.listMembers(spaceId)
  }

  // 邀请成员
  async function inviteMember(spaceId: number, data: InviteMemberRequest): Promise<SpaceMember> {
    const member = await spacesApi.inviteMember(spaceId, data)
    members.value.push(member)
    return member
  }

  // 移除成员
  async function removeMember(spaceId: number, userId: number): Promise<void> {
    await spacesApi.removeMember(spaceId, userId)
    members.value = members.value.filter((m) => m.userId !== userId)
  }

  // 重置当前空间状态
  function resetCurrentSpace(): void {
    currentSpace.value = null
    members.value = []
  }

  return {
    spaces,
    currentSpace,
    members,
    loading,
    fetchSpaces,
    fetchSpace,
    createSpace,
    updateSpace,
    deleteSpace,
    fetchMembers,
    inviteMember,
    removeMember,
    resetCurrentSpace
  }
})
