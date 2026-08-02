import jsPDF from 'jspdf'

/** Triggers a browser download of a data URL or blob URL. */
export function downloadUrl(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

/** Downloads a PNG data URL. */
export function exportPng(dataUrl: string, name: string) {
  downloadUrl(dataUrl, `${name}.png`)
}

/** Downloads an SVG string as a file. */
export function exportSvg(svg: string, name: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  downloadUrl(url, `${name}.svg`)
  URL.revokeObjectURL(url)
}

/** Builds a PDF from a PNG data URL, sized to the image. */
export function exportPdf(pngDataUrl: string, name: string) {
  const img = new Image()
  img.onload = () => {
    const orientation = img.width >= img.height ? 'landscape' : 'portrait'
    const pdf = new jsPDF({ orientation, unit: 'pt', format: [img.width, img.height] })
    pdf.addImage(pngDataUrl, 'PNG', 0, 0, img.width, img.height)
    pdf.save(`${name}.pdf`)
  }
  img.src = pngDataUrl
}
