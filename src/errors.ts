import type { WebcamError, WebcamErrorCode } from './types'

/**
 * Noms de `DOMException` rencontrés selon les navigateurs.
 *
 * Safari et Firefox ont longtemps utilisé des noms différents (`TrackStartError`,
 * `PermissionDeniedError`) ; on les ramène tous au même code.
 */
const BY_NAME: Record<string, WebcamErrorCode> = {
  NotAllowedError: 'permission-denied',
  PermissionDeniedError: 'permission-denied',
  SecurityError: 'permission-denied',
  NotFoundError: 'not-found',
  DevicesNotFoundError: 'not-found',
  OverconstrainedError: 'overconstrained',
  ConstraintNotSatisfiedError: 'overconstrained',
  NotReadableError: 'in-use',
  TrackStartError: 'in-use',
  AbortError: 'in-use',
  NotSupportedError: 'not-supported',
  TypeError: 'not-supported'
}

/** Normalise une erreur `getUserMedia`/`MediaRecorder` en cause traduisible. */
export function toWebcamError(cause: unknown): WebcamError {
  if (cause && typeof cause === 'object') {
    const name =
      typeof (cause as { name?: unknown }).name === 'string'
        ? (cause as { name: string }).name
        : 'Error'
    const message =
      typeof (cause as { message?: unknown }).message === 'string'
        ? (cause as { message: string }).message
        : ''

    return { code: BY_NAME[name] ?? 'unknown', name, message }
  }

  return { code: 'unknown', name: 'Error', message: String(cause) }
}

/** Erreur fabriquée quand l'API manque ou qu'un prérequis n'est pas rempli. */
export function unsupportedError(message: string): WebcamError {
  return { code: 'not-supported', name: 'NotSupportedError', message }
}
