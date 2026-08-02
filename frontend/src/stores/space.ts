import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '@/api/client'
import type { Space, SpaceDetail, Member, Whiteboard } from '@/types'

export const useSpaceStore = defineStore('space', () => {
  const spaces = ref<Space[]>([])
  const currentSpace = ref<SpaceDetail | null>(null)
  const boards = ref<Whiteboard[]>([])
  const currentBoard = ref<Whiteboard | null>(null)
  const loading = ref(false)

  async function fetchSpaces(q?: string) {
    loading.value = true
    try {
      spaces.value = await api.listSpaces(q)
    } finally {
      loading.value = false
    }
  }

  async function createSpace(data: { name: string; description?: string }) {
    const space = await api.createSpace(data)
    spaces.value.unshift(space)
    return space
  }

  async function fetchSpace(id: number) {
    currentSpace.value = await api.getSpace(id)
    return currentSpace.value
  }

  async function updateSpace(id: number, data: Partial<{ name: string; description: string }>) {
    const updated = await api.updateSpace(id, data)
    if (currentSpace.value) {
      currentSpace.value = { ...currentSpace.value, ...updated }
    }
    return updated
  }

  async function deleteSpace(id: number) {
    await api.deleteSpace(id)
    spaces.value = spaces.value.filter(s => s.id !== id)
  }

  async function inviteMember(spaceId: number, data: { usernameOrEmail: string; role?: string }) {
    const member = await api.inviteMember(spaceId, data)
    if (currentSpace.value && currentSpace.value.members) {
      currentSpace.value.members.push(member)
    }
    return member
  }

  async function removeMember(spaceId: number, userId: number) {
    await api.removeMember(spaceId, userId)
    if (currentSpace.value && currentSpace.value.members) {
      currentSpace.value.members = currentSpace.value.members.filter(m => m.userId !== userId)
    }
  }

  async function fetchBoards(spaceId: number) {
    boards.value = await api.listBoards(spaceId)
    return boards.value
  }

  async function createBoard(spaceId: number, title: string) {
    const board = await api.createBoard(spaceId, { title })
    boards.value.unshift(board)
    return board
  }

  async function fetchBoard(spaceId: number, boardId: number) {
    currentBoard.value = await api.getBoard(spaceId, boardId)
    return currentBoard.value
  }

  async function deleteBoard(spaceId: number, boardId: number) {
    await api.deleteBoard(spaceId, boardId)
    boards.value = boards.value.filter(b => b.id !== boardId)
  }

  function resetSpace() {
    currentSpace.value = null
    boards.value = []
    currentBoard.value = null
  }

  return {
    spaces, currentSpace, boards, currentBoard, loading,
    fetchSpaces, createSpace, fetchSpace, updateSpace, deleteSpace,
    inviteMember, removeMember,
    fetchBoards, createBoard, fetchBoard, deleteBoard, resetSpace
  }
})
