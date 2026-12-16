import type { Translator } from '@rouftomb/core'

import type { CameraStatus, WebcamError } from './types'

/** Libellé traduit d'une erreur de caméra ou d'enregistrement. */
export function describeWebcamError(error: WebcamError, t: Translator): string {
  switch (error.code) {
    case 'permission-denied':
      return t('permissionDenied')
    case 'not-found':
      return t('notFound')
    case 'not-supported':
      return t('notSupported')
    case 'in-use':
      return t('inUse')
    case 'overconstrained':
    case 'unknown':
    default:
      return t('unknownError')
  }
}

/** Libellé du cycle de vie de la caméra. */
export function describeCameraStatus(
  status: CameraStatus,
  t: Translator
): string {
  switch (status) {
    case 'requesting':
      return t('requesting')
    case 'live':
      return t('live')
    case 'error':
      return t('unknownError')
    case 'idle':
    default:
      return t('idle')
  }
}
