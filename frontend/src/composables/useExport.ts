import { fabric } from 'fabric'
import { jsPDF } from 'jspdf'

// 导出功能 composable：PNG / SVG / PDF
export function useExport(getCanvas: () => fabric.Canvas | null) {

  // 导出为 PNG
  function exportPng(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const dataUrl = canvas.toDataURL({
      format: 'png',
      quality: 1,
      multiplier: 2
    })
    downloadFile(dataUrl, 'whiteboard.png')
  }

  // 导出为 SVG
  function exportSvg(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const svg = canvas.toSVG()
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    downloadFile(url, 'whiteboard.svg')
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // 导出为 PDF
  function exportPdf(): void {
    const canvas = getCanvas()
    if (!canvas) return
    const dataUrl = canvas.toDataURL({
      format: 'jpeg',
      quality: 0.95,
      multiplier: 2
    })

    const img = new Image()
    img.onload = () => {
      const orientation = img.width > img.height ? 'landscape' : 'portrait'
      const pdf = new jsPDF({
        orientation,
        unit: 'px',
        format: [img.width, img.height]
      })
      pdf.addImage(dataUrl, 'JPEG', 0, 0, img.width, img.height)
      pdf.save('whiteboard.pdf')
    }
    img.src = dataUrl
  }

  // 触发文件下载
  function downloadFile(href: string, filename: string): void {
    const link = document.createElement('a')
    link.href = href
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return {
    exportPng,
    exportSvg,
    exportPdf
  }
}
