import { useCallback, useEffect, useRef, useState } from 'react'

import { toWebcamError, unsupportedError } from './errors'
import { capturePhoto } from './media'
import type {
  CameraStatus,
  CaptureOptions,
  MediaCapture,
  UseWebcamOptions,
  UseWebcamResult,
  WebcamError
} from './types'

const DEFAULT_VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: 'user'
}

function cameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  )
}

/**
 * Cycle de vie de la caméra : permission, flux, bascule de device, capture.
 *
 * - le flux est rattaché au `<video>` référencé par `videoRef` ;
 * - `stop` coupe les pistes (voyant de la caméra éteint) et repasse en `idle` ;
 * - les erreurs `getUserMedia` sont normalisées en `code` traduisible ;
 * - au démontage, les pistes sont arrêtées.
 *
 * ```tsx
 * const { videoRef, status, start, stop, capture } = useWebcam()
 * return <video ref={videoRef} autoPlay playsInline muted />
 * ```
 */
export function useWebcam(options: UseWebcamOptions = {}): UseWebcamResult {
  const {
    videoConstraints,
    audio = false,
    autoStart = false,
    deviceId: initialDeviceId = null,
    listDevices = true,
    onError
  } = options

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const deviceIdRef = useRef<string | null>(initialDeviceId)
  const devicesRef = useRef<MediaDeviceInfo[]>([])
  const optionsRef = useRef({ videoConstraints, audio, listDevices, onError })

  // Les options sont relues à l'appel : `start` reste stable et ne redémarre pas
  // la caméra à chaque rendu du parent.
  optionsRef.current = { videoConstraints, audio, listDevices, onError }

  const [stream, setStream] = useState<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [error, setError] = useState<WebcamError | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [deviceId, setDeviceId] = useState<string | null>(initialDeviceId)
  const [isSupported] = useState(cameraSupported)

  devicesRef.current = devices

  const applyStream = useCallback((next: MediaStream | null) => {
    const previous = streamRef.current
    streamRef.current = next
    setStream(next)

    if (previous && previous !== next) {
      previous.getTracks().forEach(track => track.stop())
    }
  }, [])

  const start = useCallback(
    async (requestedId?: string) => {
      const current = optionsRef.current

      if (!cameraSupported()) {
        const failure = unsupportedError(
          'navigator.mediaDevices.getUserMedia is not available'
        )

        setError(failure)
        setStatus('error')
        current.onError?.(failure)
        return
      }

      setStatus('requesting')
      setError(null)

      const target = requestedId ?? deviceIdRef.current ?? undefined
      const video: MediaTrackConstraints = {
        ...(current.videoConstraints ?? DEFAULT_VIDEO_CONSTRAINTS),
        ...(target ? { deviceId: { exact: target } } : {})
      }

      try {
        const next = await navigator.mediaDevices.getUserMedia({
          video,
          audio: current.audio
        })

        applyStream(next)

        const track = next.getVideoTracks()[0]
        const settings = track?.getSettings?.()
        const active = settings?.deviceId ?? target ?? null

        deviceIdRef.current = active
        setDeviceId(active)
        setStatus('live')

        if (
          current.listDevices &&
          typeof navigator.mediaDevices.enumerateDevices === 'function'
        ) {
          const all = await navigator.mediaDevices.enumerateDevices()
          const cameras = all.filter(device => device.kind === 'videoinput')

          devicesRef.current = cameras
          setDevices(cameras)
        }
      } catch (cause) {
        const failure = toWebcamError(cause)

        applyStream(null)
        setError(failure)
        setStatus('error')
        current.onError?.(failure)
      }
    },
    [applyStream]
  )

  const stop = useCallback(() => {
    applyStream(null)
    setError(null)
    setStatus('idle')
  }, [applyStream])

  const switchCamera = useCallback(async () => {
    let list = devicesRef.current

    if (
      list.length < 2 &&
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.enumerateDevices === 'function'
    ) {
      try {
        const all = await navigator.mediaDevices.enumerateDevices()

        list = all.filter(device => device.kind === 'videoinput')
        devicesRef.current = list
        setDevices(list)
      } catch {
        // Liste inchangée : on ne peut pas basculer, sans casser l'appelant.
      }
    }

    if (list.length < 2) return

    const index = list.findIndex(
      device => device.deviceId === deviceIdRef.current
    )
    const next = list[(index + 1) % list.length]

    if (next?.deviceId) await start(next.deviceId)
  }, [start])

  const capture = useCallback(
    async (captureOptions?: CaptureOptions): Promise<MediaCapture | null> => {
      const video = videoRef.current

      if (!video || !streamRef.current) return null

      return capturePhoto(video, captureOptions)
    },
    []
  )

  // Le flux suit le `<video>` : le rattachement vit dans un effet pour couvrir
  // un `start()` appelé avant que la vidéo soit montée.
  useEffect(() => {
    const video = videoRef.current

    if (!video) return

    try {
      video.srcObject = stream
    } catch {
      // `srcObject` absent (happy-dom, SSR) : le flux reste dans l'état.
    }

    if (stream) {
      try {
        const played: unknown = video.play()

        if (played && typeof (played as Promise<void>).catch === 'function') {
          void (played as Promise<void>).catch(() => {})
        }
      } catch {
        // Lecture refusée (politique d'autoplay) : l'utilisateur peut relancer.
      }
    }

    return () => {
      try {
        video.srcObject = null
      } catch {
        // Même remarque.
      }
    }
  }, [stream])

  useEffect(() => {
    if (!autoStart) return

    void start()
  }, [autoStart, start])

  useEffect(() => {
    return () => {
      const current = streamRef.current

      streamRef.current = null
      current?.getTracks().forEach(track => track.stop())
    }
  }, [])

  return {
    videoRef,
    stream,
    status,
    error,
    devices,
    deviceId,
    isSupported,
    start,
    stop,
    switchCamera,
    capture
  }
}
