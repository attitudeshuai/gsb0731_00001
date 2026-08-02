import { http } from '../api/http'
import type { SerializedObject } from './runtime'

interface PendingUpsert {
  rec: SerializedObject
  timer: ReturnType<typeof setTimeout>
}

const pendingUpserts = new Map<string, PendingUpsert>()
const DEBOUNCE_MS = 600

/** 防抖 upsert 持久化画布对象（POST 单个对象，后端按 objectUid upsert） */
export function persistUpsert(boardId: string, rec: SerializedObject) {
  if (!rec.objectUid) return
  const old = pendingUpserts.get(rec.objectUid)
  if (old) clearTimeout(old.timer)
  const timer = setTimeout(() => {
    pendingUpserts.delete(rec.objectUid)
    http.post(`/whiteboards/${boardId}/objects`, rec).catch((e) => {
      console.error('保存画布对象失败', e)
    })
  }, DEBOUNCE_MS)
  pendingUpserts.set(rec.objectUid, { rec, timer })
}

/** 立即删除持久化对象 */
export function persistDelete(boardId: string, objectUid: string) {
  const old = pendingUpserts.get(objectUid)
  if (old) {
    clearTimeout(old.timer)
    pendingUpserts.delete(objectUid)
  }
  http.del(`/whiteboards/${boardId}/objects/${objectUid}`).catch((e) => {
    console.error('删除画布对象失败', e)
  })
}

/** 页面卸载前清空防抖队列 */
export function flushPersistence() {
  for (const [, p] of pendingUpserts) {
    clearTimeout(p.timer)
  }
  pendingUpserts.clear()
}
