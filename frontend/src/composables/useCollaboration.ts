import { ref } from 'vue'
import { fabric } from 'fabric'
import type { OperationMessage } from '@/types'

export function useCollaboration(getCanvas: () => fabric.Canvas | null) {
  let lamportClock = 0
  const isApplyingRemote = ref(false)

  function tick(): number {
    lamportClock += 1
    return lamportClock
  }

  function updateClock(remoteVersion: number): void {
    lamportClock = Math.max(lamportClock, remoteVersion) + 1
  }

  function initObjectData(obj: fabric.Object, userId: number): void {
    if (!obj.data) obj.data = {}
    if (!obj.data.id) {
      obj.data.id = `${obj.type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
    if (!obj.data.version) {
      obj.data.version = tick()
    }
    obj.data.lastModifiedBy = userId
    obj.data.lastModifiedAt = new Date().toISOString()
  }

  function ensureObjectId(obj: fabric.Object): void {
    if (!obj.data) obj.data = {}
    if (!obj.data.id) {
      obj.data.id = `${obj.type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
  }

  function incrementVersion(obj: fabric.Object, userId: number): number {
    if (!obj.data) obj.data = {}
    if (!obj.data.id) {
      obj.data.id = `${obj.type}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
    obj.data.version = tick()
    obj.data.lastModifiedBy = userId
    obj.data.lastModifiedAt = new Date().toISOString()
    return obj.data.version as number
  }

  function serializeObject(obj: fabric.Object): Record<string, unknown> {
    return obj.toObject(['data', 'id']) as Record<string, unknown>
  }

  function shouldApplyRemote(
    remoteVersion: number,
    remoteTimestamp: string,
    remoteUserId: number,
    localVersion: number,
    localTimestamp: string,
    localUserId: number
  ): boolean {
    if (remoteVersion > localVersion) return true
    if (remoteVersion < localVersion) return false
    if (remoteTimestamp > localTimestamp) return true
    if (remoteTimestamp < localTimestamp) return false
    return remoteUserId > localUserId
  }

  async function applyRemoteOperation(message: OperationMessage): Promise<void> {
    const canvas = getCanvas()
    if (!canvas) return

    updateClock(message.version ?? 0)
    isApplyingRemote.value = true

    try {
      if (message.type === 'add' && message.object) {
        await applyRemoteAdd(message)
      } else if (message.type === 'modify' && message.object) {
        await applyRemoteModify(message)
      } else if (message.type === 'remove' && message.objectId) {
        applyRemoteRemove(message)
      } else if (message.type === 'clear') {
        canvas.clear()
        canvas.backgroundColor = '#1e293b'
        canvas.requestRenderAll()
      }
    } finally {
      setTimeout(() => {
        isApplyingRemote.value = false
      }, 0)
    }
  }

  async function applyRemoteAdd(message: OperationMessage): Promise<void> {
    const canvas = getCanvas()
    if (!canvas || !message.object) return

    const existing = findObjectById(message.objectId!)
    if (existing) {
      const localVer = (existing.data?.version as number) ?? 0
      const localTs = (existing.data?.lastModifiedAt as string) ?? ''
      const localUid = (existing.data?.lastModifiedBy as number) ?? 0
      if (
        shouldApplyRemote(
          message.version ?? 0,
          message.timestamp,
          message.userId,
          localVer,
          localTs,
          localUid
        )
      ) {
        await replaceObject(message.objectId!, message.object)
      }
    } else {
      await addObjectFromJSON(message.object)
    }
    canvas.requestRenderAll()
  }

  async function applyRemoteModify(message: OperationMessage): Promise<void> {
    const canvas = getCanvas()
    if (!canvas || !message.object) return

    const existing = findObjectById(message.objectId!)
    if (!existing) {
      await addObjectFromJSON(message.object)
    } else {
      const localVer = (existing.data?.version as number) ?? 0
      const localTs = (existing.data?.lastModifiedAt as string) ?? ''
      const localUid = (existing.data?.lastModifiedBy as number) ?? 0
      if (
        shouldApplyRemote(
          message.version ?? 0,
          message.timestamp,
          message.userId,
          localVer,
          localTs,
          localUid
        )
      ) {
        await replaceObject(message.objectId!, message.object)
      }
    }
    canvas.requestRenderAll()
  }

  function applyRemoteRemove(message: OperationMessage): void {
    const canvas = getCanvas()
    if (!canvas || !message.objectId) return

    const existing = findObjectById(message.objectId)
    if (existing) {
      const localVer = (existing.data?.version as number) ?? 0
      const remoteVer = message.version ?? 0
      if (remoteVer >= localVer) {
        canvas.remove(existing)
        canvas.requestRenderAll()
      }
    }
  }

  function addObjectFromJSON(objJson: Record<string, unknown>): Promise<void> {
    return new Promise((resolve) => {
      const canvas = getCanvas()
      if (!canvas) {
        resolve()
        return
      }
      fabric.util.enlivenObjects([objJson], (objects: fabric.Object[]) => {
        objects.forEach((obj) => {
          canvas.add(obj)
        })
        canvas.requestRenderAll()
        resolve()
      }, '')
    })
  }

  function replaceObject(
    objectId: string,
    objJson: Record<string, unknown>
  ): Promise<void> {
    return new Promise((resolve) => {
      const canvas = getCanvas()
      if (!canvas) {
        resolve()
        return
      }
      const existing = findObjectById(objectId)
      const zIndex = existing ? canvas.getObjects().indexOf(existing) : -1
      if (existing) canvas.remove(existing)

      fabric.util.enlivenObjects([objJson], (objects: fabric.Object[]) => {
        objects.forEach((obj) => {
          canvas.add(obj)
          if (zIndex >= 0) canvas.moveTo(obj, zIndex)
        })
        canvas.requestRenderAll()
        resolve()
      }, '')
    })
  }

  function findObjectById(id: string): fabric.Object | null {
    const canvas = getCanvas()
    if (!canvas) return null
    return canvas.getObjects().find((o) => o.data?.id === id) || null
  }

  return {
    isApplyingRemote,
    tick,
    updateClock,
    initObjectData,
    ensureObjectId,
    incrementVersion,
    serializeObject,
    applyRemoteOperation,
    findObjectById
  }
}
