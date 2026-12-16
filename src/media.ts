import type { CaptureOptions, MediaCapture } from './types'

/** Types essayés dans l'ordre : Chrome/Firefox d'abord, puis Safari. */
export const VIDEO_MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4;codecs=avc1',
  'video/mp4'
] as const

let sequence = 0

function objectUrl(blob: Blob): string {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return ''
  }

  return URL.createObjectURL(blob)
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Enveloppe un `Blob` en média prêt pour la galerie (id, URL, type). */
export function createMediaCapture(
  kind: MediaCapture['kind'],
  blob: Blob,
  extras: Partial<
    Pick<MediaCapture, 'width' | 'height' | 'duration' | 'mimeType'>
  > = {}
): MediaCapture {
  sequence += 1

  return {
    id: `media-${sequence.toString(36)}-${Date.now().toString(36)}`,
    kind,
    blob,
    url: objectUrl(blob),
    mimeType:
      extras.mimeType ||
      blob.type ||
      (kind === 'photo' ? 'image/jpeg' : 'video/webm'),
    createdAt: new Date(),
    ...extras
  }
}

export function extensionFor(mimeType: string): string {
  if (mimeType.includes('png')) return 'png'
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'jpg'
  if (mimeType.includes('mp4')) return 'mp4'
  if (mimeType.includes('webm')) return 'webm'

  return 'bin'
}

/** `webcam-2026-12-16-143207.jpg`, stable et triable. */
export function captureFileName(media: MediaCapture): string {
  const date = media.createdAt
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join('-')
  const time = [pad(date.getHours()), pad(date.getMinutes())].join('')
  const seconds = pad(date.getSeconds())

  return `webcam-${stamp}-${time}${seconds}.${extensionFor(media.mimeType)}`
}

/**
 * Capture la frame courante de la vidéo en photo.
 *
 * `null` quand la vidéo n'a pas encore de dimensions (métadonnées non chargées)
 * ou que le canvas est indisponible : l'appelant peut réessayer.
 */
export async function capturePhoto(
  video: HTMLVideoElement,
  options: CaptureOptions = {}
): Promise<MediaCapture | null> {
  if (typeof document === 'undefined') return null

  const width = video.videoWidth
  const height = video.videoHeight

  if (!width || !height) return null

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')

  if (!context) return null

  context.drawImage(video, 0, 0, width, height)

  const type = options.type ?? 'image/jpeg'
  const quality = options.quality ?? 0.92

  const blob = await new Promise<Blob | null>(resolve => {
    canvas.toBlob(resolve, type, quality)
  })

  if (!blob) return null

  return createMediaCapture('photo', blob, { width, height, mimeType: type })
}

/**
 * Lance le téléchargement d'un média.
 *
 * L'URL d'objet est réutilisée : elle reste valide pour la galerie. Sans URL
 * (SSR), rien n'est déclenché et le nom de fichier est quand même renvoyé.
 */
export function downloadMedia(
  media: MediaCapture,
  filename = captureFileName(media)
): string {
  if (typeof document === 'undefined' || !media.url) return filename

  const anchor = document.createElement('a')
  anchor.href = media.url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  return filename
}

/** Le partage de fichiers est-il disponible ? */
export function canShareMedia(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  )
}

/**
 * Partage via l'API Web Share, avec repli sur le téléchargement.
 *
 * Renvoie `true` si le partage a été remis au système. L'appelant peut alors
 * éviter de télécharger en doublon.
 */
export async function shareMedia(
  media: MediaCapture,
  filename = captureFileName(media)
): Promise<boolean> {
  if (!canShareMedia()) return false

  const file = new File([media.blob], filename, { type: media.mimeType })
  const data: ShareData = { files: [file], title: filename }

  if (typeof navigator.canShare === 'function' && !navigator.canShare(data)) {
    return false
  }

  try {
    await navigator.share(data)

    return true
  } catch {
    // Abandon de la feuille de partage : ce n'est pas une erreur à afficher.
    return false
  }
}

/** `MediaRecorder` est-il présent et annonce-t-il ce type ? */
export function supportsMimeType(type: string): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    (typeof MediaRecorder.isTypeSupported !== 'function' ||
      MediaRecorder.isTypeSupported(type))
  )
}

/**
 * Type MIME d'enregistrement.
 *
 * Le type explicite gagne s'il est annoncé ; sinon on prend le premier de la
 * liste supporté (webm sur Chrome/Firefox, mp4 sur Safari).
 */
export function pickMimeType(
  preferred?: string,
  candidates: readonly string[] = VIDEO_MIME_TYPES
): string | undefined {
  if (preferred && supportsMimeType(preferred)) return preferred

  return candidates.find(supportsMimeType)
}

/** `MediaRecorder` existe-t-il dans ce runtime ? */
export function isRecordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined'
}
