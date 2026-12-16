import { useCallback, useEffect, useRef, useState } from 'react'

import { toWebcamError, unsupportedError } from './errors'
import { isRecordingSupported, pickMimeType } from './media'
import type { UseMediaRecorderOptions, UseMediaRecorderResult } from './types'

/**
 * Enregistrement du flux courant via `MediaRecorder`.
 *
 * Le hook est indépendant de la caméra : il reçoit le `MediaStream` et ne fait
 * que produire un `Blob` (webm sur Chrome/Firefox, mp4 sur Safari) avec un
 * chronomètre. L'arrêt de la caméra clôt l'enregistrement en cours.
 */
export function useMediaRecorder(
  stream: MediaStream | null,
  options: UseMediaRecorderOptions = {}
): UseMediaRecorderResult {
  const {
    mimeType: preferredMimeType,
    videoBitsPerSecond,
    audioBitsPerSecond
  } = options

  const [isSupported] = useState(isRecordingSupported)
  const [isRecording, setIsRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [mimeType, setMimeType] = useState<string | null>(null)
  const [error, setError] = useState<ReturnType<typeof toWebcamError> | null>(
    null
  )

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const resolveRef = useRef<((blob: Blob | null) => void) | null>(null)
  const startedAtRef = useRef(0)
  const streamRef = useRef(stream)
  streamRef.current = stream
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const settle = useCallback((result: Blob | null) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    chunksRef.current = []
    recorderRef.current = null

    if (mountedRef.current) {
      setIsRecording(false)
      setElapsed(0)
    }

    resolve?.(result)
  }, [])

  const stop = useCallback((): Promise<Blob | null> => {
    return new Promise(resolve => {
      const recorder = recorderRef.current

      if (!recorder || recorder.state === 'inactive') {
        resolve(null)
        return
      }

      resolveRef.current = resolve

      try {
        recorder.stop()
      } catch {
        settle(null)
      }
    })
  }, [settle])

  const start = useCallback((): boolean => {
    if (!isSupported) {
      setError(unsupportedError('MediaRecorder is not available'))
      return false
    }

    if (!streamRef.current) {
      setError(unsupportedError('No media stream to record'))
      return false
    }

    if (recorderRef.current) return false

    const chosen = pickMimeType(preferredMimeType)

    try {
      const recorder = new MediaRecorder(streamRef.current, {
        ...(chosen ? { mimeType: chosen } : {}),
        ...(videoBitsPerSecond ? { videoBitsPerSecond } : {}),
        ...(audioBitsPerSecond ? { audioBitsPerSecond } : {})
      })

      const recordedType = recorder.mimeType || chosen || 'video/webm'

      chunksRef.current = []

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0)
          chunksRef.current.push(event.data)
      }

      recorder.onstop = () => {
        const blob =
          chunksRef.current.length > 0
            ? new Blob(chunksRef.current, { type: recordedType })
            : null

        settle(blob)
      }

      recorder.onerror = event => {
        const cause = (event as unknown as { error?: DOMException }).error

        setError(toWebcamError(cause ?? event))
        settle(null)
      }

      recorder.start()

      recorderRef.current = recorder
      startedAtRef.current = Date.now()
      setMimeType(recordedType)
      setError(null)
      setElapsed(0)
      setIsRecording(true)

      return true
    } catch (cause) {
      setError(toWebcamError(cause))
      return false
    }
  }, [
    audioBitsPerSecond,
    isSupported,
    preferredMimeType,
    settle,
    videoBitsPerSecond
  ])

  // Chronomètre au quart de seconde : assez fluide, sans rendre à 60 fps.
  useEffect(() => {
    if (!isRecording) return

    const timer = setInterval(() => {
      setElapsed(Date.now() - startedAtRef.current)
    }, 250)

    return () => clearInterval(timer)
  }, [isRecording])

  const abort = useCallback(() => {
    const recorder = recorderRef.current

    if (!recorder || recorder.state === 'inactive') return

    try {
      recorder.stop()
    } catch {
      settle(null)
    }
  }, [settle])

  // Changement ou arrêt du flux pendant un enregistrement : on le clôt.
  useEffect(() => {
    if (!isRecording) return

    return abort
  }, [abort, isRecording, stream])

  // Démontage : on arrête le recorder pour libérer le flux.
  useEffect(() => abort, [abort])

  return {
    isSupported,
    isRecording,
    elapsed,
    mimeType,
    error,
    start,
    stop
  }
}
