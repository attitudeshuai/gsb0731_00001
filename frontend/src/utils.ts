import type { OperationRecord } from './types'

/** 将后端返回的 UTC ISO 字符串转为本地时间字符串 */
export function toLocalTime(s: string): string {
  if (!s) return ''
  const hasTz = /Z$|[+-]\d{2}:?\d{2}$/.test(s)
  const d = new Date(hasTz ? s : `${s}Z`)
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString()
}

/** 根据用户名生成稳定的颜色 */
export function colorFor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) % 360
  }
  return `hsl(${h} 70% 45%)`
}

const TYPE_LABELS: Record<string, string> = {
  rect: '矩形',
  ellipse: '圆形',
  circle: '圆形',
  line: '直线',
  arrow: '箭头',
  path: '画笔',
  'i-text': '文本',
  text: '文本',
  textbox: '文本',
  note: '便签',
  group: '组合',
  triangle: '三角形',
  'mindmap-node': '思维导图节点',
  'mindmap-edge': '连线',
}

export function typeLabel(t?: string): string {
  return TYPE_LABELS[t || ''] || '对象'
}

export function describeOperation(op: OperationRecord): string {
  let p: unknown = op.payload
  if (typeof p === 'string') {
    try {
      p = JSON.parse(p)
    } catch {
      p = null
    }
  }
  const rec = p as { data?: { wbType?: string; type?: string }; wbType?: string; type?: string } | null
  const data = rec?.data ?? rec
  const label = typeLabel(data?.wbType || data?.type)
  switch (op.opType) {
    case 'OBJECT_ADDED':
      return `添加了${label}`
    case 'OBJECT_UPDATED':
      return `修改了${label}`
    case 'OBJECT_REMOVED':
      return `删除了${label}`
    case 'MINDMAP_CHANGED':
      return '更新了思维导图'
    case 'UNDO':
      return '撤销了操作'
    case 'REDO':
      return '重做了操作'
    default:
      return op.opType
  }
}
