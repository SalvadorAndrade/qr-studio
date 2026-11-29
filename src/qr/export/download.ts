import type { VerifiedExport } from './types'

/** Starts a user-initiated browser download and revokes its temporary Blob URL. */
export function startVerifiedDownload(file: VerifiedExport): void {
  if (file.blob.size === 0 || file.blob.type !== file.mimeType) {
    throw new Error('The verified file is no longer available. Validate it again before downloading.')
  }

  const url = URL.createObjectURL(file.blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.filename
  anchor.rel = 'noopener'
  anchor.hidden = true
  try {
    document.body.append(anchor)
    anchor.click()
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('The browser could not start this download. Validate the file and try again.')
  } finally {
    anchor.remove()
  }

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
