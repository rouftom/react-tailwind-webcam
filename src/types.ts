import type { RefObject } from 'react'

/** Cycle de vie de la caméra. */
export type CameraStatus = 'idle' | 'requesting' | 'live' | 'error'

/** Cause normalisée d'un échec, pour choisir un libellé traduit. */
export type WebcamErrorCode =
  | 'permission-denied'
  | 'not-found'
  | 'not-supported'
  | 'in-use'
  | 'overconstrained'
  | 'unknown'

export interface WebcamError {
  code: WebcamErrorCode
  /** Nom d'origine (`NotAllowedError`, `NotFoundError`…), gardé pour le diagnostic. */
  name: string
  /** Message d'origine du navigateur, jamais traduit. */
  message: string
}

/**
 * Un média capturé (photo ou vidéo).
 *
 * `url` est une URL d'objet : elle est révoquée par `useMediaGallery` au retrait
 * de l'élément, et doit l'être par l'appelant s'il gère sa propre galerie.
 */
export interface MediaCapture {
  id: string
  kind: 'photo' | 'video'
  blob: Blob
  url: string
  mimeType: string
  width?: number
  height?: number
  /** Durée en millisecondes (vidéo). */
  duration?: number
  createdAt: Date
}

export interface CaptureOptions {
  /** Type de la photo. Défaut : `image/jpeg`. */
  type?: 'image/jpeg' | 'image/png'
  /** Qualité JPEG, `0` → `1`. Défaut : `0.92`. */
  quality?: number
}

export interface UseWebcamOptions {
  /** Contraintes vidéo demandées. Défaut : `{ facingMode: 'user' }`. */
  videoConstraints?: MediaTrackConstraints
  /** Demander aussi le micro (utile pour le vumètre et l'enregistrement). */
  audio?: boolean
  /** Démarrer au montage. Défaut : `false` (une permission se demande sur action). */
  autoStart?: boolean
  /** Caméra initiale, par `deviceId`. */
  deviceId?: string | null
  /** Énumérer les caméras après autorisation. Défaut : `true`. */
  listDevices?: boolean
  onError?: (error: WebcamError) => void
}

export interface UseWebcamResult {
  /** À poser sur le `<video>` : le flux y est rattaché par le hook. */
  videoRef: RefObject<HTMLVideoElement | null>
  stream: MediaStream | null
  status: CameraStatus
  error: WebcamError | null
  /** Caméras connues ; les libellés ne sont remplis qu'après autorisation. */
  devices: MediaDeviceInfo[]
  deviceId: string | null
  isSupported: boolean
  /** Démarre (ou redémarre) sur `deviceId`, sinon la caméra courante. */
  start: (deviceId?: string) => Promise<void>
  stop: () => void
  /** Passe à la caméra suivante de la liste. */
  switchCamera: () => Promise<void>
  /** Capture la frame courante en photo. `null` si la vidéo n'est pas prête. */
  capture: (options?: CaptureOptions) => Promise<MediaCapture | null>
}

export interface UseMediaRecorderOptions {
  /** Type MIME préféré (`video/webm;codecs=vp9`, `video/mp4`…). */
  mimeType?: string
  videoBitsPerSecond?: number
  audioBitsPerSecond?: number
}

export interface UseMediaRecorderResult {
  isSupported: boolean
  isRecording: boolean
  /** Millisecondes écoulées depuis le début de l'enregistrement. */
  elapsed: number
  /** Type MIME réellement retenu par le navigateur. */
  mimeType: string | null
  error: WebcamError | null
  /** Démarre l'enregistrement. `false` si le flux ou `MediaRecorder` manque. */
  start: () => boolean
  /** Arrête et résout avec le fichier vidéo, ou `null` s'il est vide. */
  stop: () => Promise<Blob | null>
}

export interface UseMediaGalleryResult {
  items: MediaCapture[]
  add: (item: MediaCapture) => void
  remove: (id: string) => void
  /** Retire tout et révoque les URL d'objet. */
  clear: () => void
}
