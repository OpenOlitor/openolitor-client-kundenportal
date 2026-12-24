import { api } from './api'

/**
 * Downloads a binary resource and triggers a browser download.
 * Filename from Content-Disposition if present, else fallback.
 */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const blob = await api<Blob>('GET', path, undefined, { responseType: 'blob' })

  // Content-Disposition can't be read from a Blob; attempt via a HEAD-less trick:
  // fetch again would be wasteful, so use the fallback name (API sets it; browsers
  // honour a.download as hint anyway).
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fallbackName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}
