export { Webcam } from './components/Webcam'
export type { WebcamProps } from './components/Webcam'

export { toWebcamError, unsupportedError } from './errors'

export { formatBytes, formatDuration } from './format'

export { createWebcamTranslator, useWebcamTranslator } from './i18n'

export { describeCameraStatus, describeWebcamError } from './messages'

export {
  canShareMedia,
  captureFileName,
  capturePhoto,
  createMediaCapture,
  downloadMedia,
  extensionFor,
  isRecordingSupported,
  pickMimeType,
  shareMedia,
  supportsMimeType,
  VIDEO_MIME_TYPES
} from './media'

export { useAudioLevel } from './useAudioLevel'
export { revokeMedia, useMediaGallery } from './useMediaGallery'
export { useMediaRecorder } from './useMediaRecorder'
export { useWebcam } from './useWebcam'

export type {
  CameraStatus,
  CaptureOptions,
  MediaCapture,
  UseMediaGalleryResult,
  UseMediaRecorderOptions,
  UseMediaRecorderResult,
  UseWebcamOptions,
  UseWebcamResult,
  WebcamError,
  WebcamErrorCode
} from './types'
