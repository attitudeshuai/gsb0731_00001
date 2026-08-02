import { ref } from 'vue'
import type { BroadcastPayload } from './historyTypes'

export interface HistoryEntry {
  scope: 'canvas' | 'mindmap'
  label: string
  apply: () => void | Promise<void>
  revert: () => void | Promise<void>
  broadcast: BroadcastPayload
  redoBroadcast?: BroadcastPayload
}

const MAX_HISTORY = 200

export function useHistory() {
  const undoStack = ref<HistoryEntry[]>([])
  const redoStack = ref<HistoryEntry[]>([])
  const applying = { value: false }

  const canUndo = () => undoStack.value.length > 0
  const canRedo = () => redoStack.value.length > 0

  function push(entry: HistoryEntry) {
    if (applying.value) return
    undoStack.value.push(entry)
    if (undoStack.value.length > MAX_HISTORY) {
      undoStack.value.shift()
    }
    redoStack.value = []
  }

  async function undo(): Promise<HistoryEntry | null> {
    const entry = undoStack.value.pop()
    if (!entry) return null
    applying.value = true
    try {
      await entry.revert()
      redoStack.value.push(entry)
    } finally {
      applying.value = false
    }
    return entry
  }

  async function redo(): Promise<HistoryEntry | null> {
    const entry = redoStack.value.pop()
    if (!entry) return null
    applying.value = true
    try {
      await entry.apply()
      undoStack.value.push(entry)
    } finally {
      applying.value = false
    }
    return entry
  }

  function clear() {
    undoStack.value = []
    redoStack.value = []
  }

  return { undoStack, redoStack, canUndo, canRedo, push, undo, redo, clear, applying }
}
