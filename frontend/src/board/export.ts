import { jsPDF } from 'jspdf'
import { useBoardStore } from '../stores/board'

function fileName(ext: string): string {
  const s = useBoardStore()
  const ts = new Date().toISOString().replace(/[:.]/g, '-')
  const base = (s.title || '白板').replace(/[\\/:*?"<>|]/g, '_')
  return `${base}_${ts}.${ext}`
}

function download(href: string, name: string) {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}

export function exportPNG() {
  const canvas = useBoardStore().canvas
  if (!canvas) return
  const url = canvas.toDataURL({ format: 'png', multiplier: 2 })
  download(url, fileName('png'))
}

export function exportSVG() {
  const canvas = useBoardStore().canvas
  if (!canvas) return
  const svg = canvas.toSVG({})
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  download(url, fileName('svg'))
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function exportPDF() {
  const canvas = useBoardStore().canvas
  if (!canvas) return
  const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 2 })
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const pw = pdf.internal.pageSize.getWidth()
  const ph = pdf.internal.pageSize.getHeight()
  const iw = canvas.getWidth() * 2
  const ih = canvas.getHeight() * 2
  const scale = Math.min(pw / iw, ph / ih)
  const w = iw * scale
  const h = ih * scale
  pdf.addImage(dataUrl, 'PNG', (pw - w) / 2, (ph - h) / 2, w, h)
  pdf.save(fileName('pdf'))
}
