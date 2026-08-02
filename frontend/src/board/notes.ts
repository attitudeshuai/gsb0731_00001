import { Group, Rect, Textbox } from 'fabric'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { useBoardStore } from '../stores/board'
import { CUSTOM_PROPS, diffFields, findByUid, pickFields, runtime, serializeObject } from './runtime'
import type { WbObject } from './runtime'
import { persistUpsert } from './persistence'
import { moveToIndex, pushUndo, refreshLayers } from './boardCanvas'

export const NOTE_COLORS: Record<string, { bg: string; border: string; name: string }> = {
  yellow: { bg: '#FEF9C3', border: '#FACC15', name: '黄' },
  green: { bg: '#DCFCE7', border: '#4ADE80', name: '绿' },
  blue: { bg: '#DBEAFE', border: '#60A5FA', name: '蓝' },
  pink: { bg: '#FCE7F3', border: '#F472B6', name: '粉' },
  purple: { bg: '#EDE9FE', border: '#A78BFA', name: '紫' },
}

/**
 * Markdown 渲染（防存储型 XSS）：
 * 1. 先转义尖括号，使便签中的原始 HTML 按纯文本处理；
 * 2. marked 生成的 HTML 再经 DOMPurify 白名单消毒 ——
 *    剥离 javascript:/vbscript: 链接、on* 事件属性及一切危险标签。
 */
export function renderMarkdown(md: string): string {
  const escaped = md.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const html = marked.parse(escaped, { async: false }) as string
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } })
}

export function markdownToPlain(md: string): string {
  const html = renderMarkdown(md)
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim()
}

function store() {
  return useBoardStore()
}

export function buildNoteGroup(
  uid: string,
  center: { x: number; y: number },
  colorKey: string,
  markdown: string,
  plainText: string,
): WbObject {
  const c = NOTE_COLORS[colorKey] || NOTE_COLORS.yellow
  const W = 220
  const H = 170
  const rect = new Rect({
    left: center.x - W / 2,
    top: center.y - H / 2,
    width: W,
    height: H,
    rx: 12,
    ry: 12,
    fill: c.bg,
    stroke: c.border,
    strokeWidth: 1.5,
  })
  const text = new Textbox(plainText || '双击编辑便签', {
    left: center.x - W / 2 + 14,
    top: center.y - H / 2 + 12,
    width: W - 28,
    fontSize: 14,
    fill: '#334155',
    fontFamily: 'Arial, "Microsoft YaHei", sans-serif',
    splitByGrapheme: true,
  })
  const group = new Group([rect, text]) as WbObject
  group.uid = uid
  group.wbType = 'note'
  group.noteColor = colorKey
  group.markdown = markdown
  return group
}

/** 在指定位置放置便签 */
export function placeNote(p: { x: number; y: number }) {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const group = buildNoteGroup(crypto.randomUUID(), p, s.noteColor, '', '')
  canvas.add(group)
  canvas.setActiveObject(group)
}

export function openNoteModal(group: WbObject) {
  const s = store()
  s.noteModal.visible = true
  s.noteModal.uid = group.uid || ''
  s.noteModal.markdown = group.markdown || ''
  s.noteModal.color = group.noteColor || 'yellow'
}

export function saveNoteModal() {
  const s = store()
  const canvas = s.canvas
  if (!canvas) return
  const group = findByUid(canvas, s.noteModal.uid)
  if (!group) {
    s.noteModal.visible = false
    return
  }
  const before = group.toObject(CUSTOM_PROPS) as Record<string, unknown>
  const beforeVersion = group.version
  const zIndex = canvas.getObjects().indexOf(group)
  const center = group.getCenterPoint()

  // 重建过程抑制 add/remove 事件广播（这是一次"修改"，不是删了再建）
  runtime.suppress = true
  canvas.remove(group)
  const md = s.noteModal.markdown
  const plain = markdownToPlain(md)
  const ng = buildNoteGroup(group.uid as string, center, s.noteModal.color, md, plain)
  ng.version = beforeVersion // 重建不丢服务端版本号
  canvas.add(ng)
  runtime.suppress = false
  moveToIndex(canvas, ng, zIndex)

  // 字段级差异：撤销栈与广播只携带变更字段，不覆盖他人对便签的并发修改
  const after = ng.toObject(CUSTOM_PROPS) as Record<string, unknown>
  const fields = diffFields(before, after)
  if (!fields.length) {
    canvas.setActiveObject(ng)
    canvas.requestRenderAll()
    refreshLayers()
    s.noteModal.visible = false
    return
  }
  pushUndo({
    kind: 'modify',
    uid: ng.uid as string,
    fields,
    before: pickFields(before, fields),
    after: pickFields(after, fields),
    zBefore: zIndex,
    zAfter: zIndex,
  })

  const rec = serializeObject(canvas, ng)
  rec.changedFields = fields
  runtime.sendOp('OBJECT_UPDATED', rec)
  persistUpsert(s.boardId, rec)
  canvas.setActiveObject(ng)
  canvas.requestRenderAll()
  refreshLayers()
  s.noteModal.visible = false
}
