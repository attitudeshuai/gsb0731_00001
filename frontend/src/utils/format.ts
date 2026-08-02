import type { AxiosError } from 'axios'

/** Extracts a human-readable message from an axios error. */
export function errMessage(e: unknown, fallback = '操作失败'): string {
  const err = e as AxiosError<any>
  return err?.response?.data?.message || err?.message || fallback
}

/** Returns initials for an avatar bubble. */
export function initials(name: string): string {
  if (!name) return '?'
  return name.trim().slice(0, 2).toUpperCase()
}

/** Formats a UTC ISO timestamp into the viewer's local time. */
export function formatLocal(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString()
}
