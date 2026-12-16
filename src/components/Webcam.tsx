import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { cn } from '@rouftomb/core'
import type { MessageOverrides, Translator } from '@rouftomb/core'

import { formatBytes, formatDuration } from '../format'
import { useWebcamTranslator } from '../i18n'
import {
  canShareMedia,
  createMediaCapture,
  downloadMedia,
  isRecordingSupported,
  shareMedia
} from '../media'
import { describeCameraStatus, describeWebcamError } from '../messages'
import type { MediaCapture, UseWebcamOptions } from '../types'
import { useAudioLevel } from '../useAudioLevel'
import { useMediaGallery } from '../useMediaGallery'
import { useMediaRecorder } from '../useMediaRecorder'
import { useWebcam } from '../useWebcam'

export interface WebcamProps extends UseWebcamOptions {
  /** Titre au-dessus du cadre. */
  title?: ReactNode
  locale?: string
  /** Surcharges de libellés, fusionnées avec le dictionnaire de la locale. */
  messages?: MessageOverrides
  className?: string
  /** Classes du cadre vidéo (ratio, arrondi…). */
  frameClassName?: string
  /** Classes de l'élément `<video>`. */
  videoClassName?: string
  /** Miroir initial. Défaut : `true` (caméra frontale). */
  mirrored?: boolean
  /** Afficher le bouton miroir. Défaut : `true`. */
  showMirrorToggle?: boolean
  /** Ratio du cadre. Défaut : `'4 / 3'`. */
  aspectRatio?: string
  /** Type de photo. Défaut : `image/jpeg`. */
  captureFormat?: 'image/jpeg' | 'image/png'
  /** Qualité JPEG, `0` → `1`. Défaut : `0.92`. */
  captureQuality?: number
  /** Type MIME d'enregistrement préféré. */
  videoMimeType?: string
  /** Afficher la galerie. Défaut : `true`. */
  showGallery?: boolean
  /** Afficher le vumètre quand le micro est actif. Défaut : `true`. */
  showAudioLevel?: boolean
  /** Afficher les contrôles. Défaut : `true`. */
  showControls?: boolean
  /** Appelé pour chaque photo ou vidéo capturée. */
  onCapture?: (media: MediaCapture) => void
  /** Appelé quand la galerie change (pas au montage). */
  onGalleryChange?: (items: MediaCapture[]) => void
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  )
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  )
}

function RecordIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <circle cx="12" cy="12" r="6" />
    </svg>
  )
}

function PhotoIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  )
}

function SwitchIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </svg>
  )
}

function MirrorIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 3v18" />
      <path d="M8 7 4 12l4 5z" />
      <path d="m16 7 4 5-4 5z" />
    </svg>
  )
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 4v10" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  )
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 10.5 6.8-4" />
      <path d="m8.6 13.5 6.8 4" />
    </svg>
  )
}

function CrossIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

const buttonBase = cn(
  'inline-flex items-center justify-center gap-1.5 rounded-[var(--rt-radius-sm,0.25rem)]',
  'px-3 py-1.5 text-sm font-medium transition-colors',
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
  'focus-visible:outline-[var(--rt-color-focus,#93c5fd)]',
  'disabled:cursor-not-allowed disabled:opacity-50'
)

const primaryButton = cn(
  buttonBase,
  'bg-[var(--rt-color-primary,#2563eb)] text-white',
  'hover:bg-[var(--rt-color-primary-hover,#1d4ed8)]'
)

const secondaryButton = cn(
  buttonBase,
  'border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)]',
  'text-[var(--rt-color-foreground,#0f172a)]',
  'hover:bg-[var(--rt-color-surface-muted,#f8fafc)]'
)

const dangerButton = cn(
  buttonBase,
  'bg-[var(--rt-color-danger,#dc2626)] text-white',
  'hover:bg-[var(--rt-color-danger-hover,#b91c1c)]'
)

const iconButton = cn(
  'inline-flex size-7 items-center justify-center rounded-[var(--rt-radius-sm,0.25rem)]',
  'text-[var(--rt-color-foreground-muted,#64748b)] transition-colors',
  'hover:bg-[var(--rt-color-surface-muted,#f8fafc)] hover:text-[var(--rt-color-foreground,#0f172a)]',
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
  'focus-visible:outline-[var(--rt-color-focus,#93c5fd)]'
)

function captureAlt(media: MediaCapture, t: Translator, locale?: string) {
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(media.createdAt)

  return `${t(media.kind)} - ${time}`
}

/**
 * Webcam prête à l'emploi : aperçu, miroir, capture photo, enregistrement,
 * vumètre et galerie.
 *
 * Le composant habille `useWebcam`, `useMediaRecorder` et `useMediaGallery` :
 * chacun s'utilise seul pour une interface maison.
 *
 * ```tsx
 * <Webcam
 *   locale="fr"
 *   audio
 *   onCapture={media => upload(media.blob)}
 * />
 * ```
 */
export function Webcam({
  videoConstraints,
  audio = false,
  autoStart = false,
  deviceId: initialDeviceId,
  listDevices,
  onError,
  title,
  locale,
  messages,
  className,
  frameClassName,
  videoClassName,
  mirrored = true,
  showMirrorToggle = true,
  aspectRatio = '4 / 3',
  captureFormat = 'image/jpeg',
  captureQuality = 0.92,
  videoMimeType,
  showGallery = true,
  showAudioLevel = true,
  showControls = true,
  onCapture,
  onGalleryChange
}: WebcamProps) {
  const t = useWebcamTranslator(locale, messages)
  const {
    videoRef,
    stream,
    status,
    error,
    devices,
    isSupported,
    start,
    stop,
    switchCamera,
    capture
  } = useWebcam({
    videoConstraints,
    audio,
    autoStart,
    deviceId: initialDeviceId,
    listDevices,
    onError
  })

  const {
    items: mediaItems,
    add: addMedia,
    remove: removeMedia
  } = useMediaGallery()

  const recorder = useMediaRecorder(stream, { mimeType: videoMimeType })
  const level = useAudioLevel(stream, audio && showAudioLevel)
  const [isMirrored, setIsMirrored] = useState(mirrored)

  const live = status === 'live'
  const busy = status === 'requesting'

  // Le changement de galerie est signalé hors du montage, comme l'uploader.
  const galleryRef = useRef(onGalleryChange)
  galleryRef.current = onGalleryChange
  const firstGalleryRender = useRef(true)

  useEffect(() => {
    if (firstGalleryRender.current) {
      firstGalleryRender.current = false
      return
    }

    galleryRef.current?.(mediaItems)
  }, [mediaItems])

  const handleCapture = useCallback(async () => {
    const media = await capture({
      type: captureFormat,
      quality: captureQuality
    })

    if (!media) return

    addMedia(media)
    onCapture?.(media)
  }, [addMedia, capture, captureFormat, captureQuality, onCapture])

  const handleRecord = useCallback(async () => {
    if (!recorder.isRecording) {
      recorder.start()
      return
    }

    const duration = recorder.elapsed
    const blob = await recorder.stop()

    if (!blob || blob.size === 0) return

    const media = createMediaCapture('video', blob, {
      duration,
      mimeType: blob.type
    })

    addMedia(media)
    onCapture?.(media)
  }, [addMedia, onCapture, recorder])

  const handleStop = useCallback(() => {
    if (recorder.isRecording) void recorder.stop()

    stop()
  }, [recorder, stop])

  const handleShare = useCallback(async (media: MediaCapture) => {
    const shared = await shareMedia(media)

    if (!shared) downloadMedia(media)
  }, [])

  const statusLabel = recorder.isRecording
    ? t('recording')
    : describeCameraStatus(status, t)
  const percent = Math.round(level * 100)

  return (
    <section
      role="group"
      aria-label={t('webcam')}
      className={cn('flex flex-col gap-3', className)}
    >
      {title ? (
        <h2 className="text-base font-semibold text-[var(--rt-color-foreground,#0f172a)]">
          {title}
        </h2>
      ) : null}

      <div
        className={cn(
          'relative overflow-hidden rounded-[var(--rt-radius-md,0.5rem)]',
          'border border-[var(--rt-color-border,#e2e8f0)] bg-[#0f172a]',
          frameClassName
        )}
        style={{ aspectRatio }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={cn(
            'size-full object-cover',
            isMirrored && '-scale-x-100',
            videoClassName
          )}
        />

        {!live ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/70"
          >
            <CameraIcon className="size-10" />
            <span className="text-sm">{statusLabel}</span>
          </div>
        ) : null}

        <div className="absolute left-2 top-2 flex items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className="rounded-[var(--rt-radius-full,9999px)] bg-black/60 px-2 py-0.5 text-xs font-medium text-white"
          >
            {statusLabel}
          </span>
          {recorder.isRecording ? (
            <span className="flex items-center gap-1 rounded-[var(--rt-radius-full,9999px)] bg-[var(--rt-color-danger,#dc2626)] px-2 py-0.5 text-xs font-medium tabular-nums text-white">
              <RecordIcon className="size-2.5 animate-pulse" />
              {formatDuration(recorder.elapsed)}
            </span>
          ) : null}
        </div>

        {audio && showAudioLevel ? (
          <div
            role="meter"
            aria-label={t('audioLevel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="absolute bottom-2 left-2 h-1.5 w-24 overflow-hidden rounded-[var(--rt-radius-full,9999px)] bg-white/25"
          >
            <div
              className="h-full rounded-[var(--rt-radius-full,9999px)] bg-[var(--rt-color-success,#10b981)] transition-[width] duration-75"
              style={{ width: `${percent}%` }}
            />
          </div>
        ) : null}
      </div>

      {!isSupported ? (
        <p
          role="alert"
          className="text-sm text-[var(--rt-color-danger,#dc2626)]"
        >
          {t('notSupported')}
        </p>
      ) : null}

      {error && isSupported ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-danger,#dc2626)] bg-[var(--rt-color-danger-muted,#fef2f2)] px-3 py-2 text-sm text-[var(--rt-color-danger,#b91c1c)]"
        >
          <span>{describeWebcamError(error, t)}</span>
          <button
            type="button"
            onClick={() => void start()}
            className={secondaryButton}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {showControls ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (live ? handleStop() : void start())}
            disabled={busy}
            className={live ? dangerButton : primaryButton}
          >
            {live ? (
              <StopIcon className="size-3.5" />
            ) : (
              <CameraIcon className="size-4" />
            )}
            {busy ? t('requesting') : live ? t('stop') : t('start')}
          </button>

          <button
            type="button"
            onClick={() => void handleCapture()}
            disabled={!live}
            className={secondaryButton}
          >
            <PhotoIcon className="size-4" />
            {t('capture')}
          </button>

          {isRecordingSupported() ? (
            <button
              type="button"
              onClick={() => void handleRecord()}
              disabled={!live}
              aria-pressed={recorder.isRecording}
              className={recorder.isRecording ? dangerButton : secondaryButton}
            >
              {recorder.isRecording ? (
                <StopIcon className="size-3.5" />
              ) : (
                <RecordIcon className="size-3.5 text-[var(--rt-color-danger,#dc2626)]" />
              )}
              {recorder.isRecording ? t('stopRecording') : t('record')}
            </button>
          ) : (
            <span className="text-xs text-[var(--rt-color-foreground-muted,#64748b)]">
              {t('recordingUnsupported')}
            </span>
          )}

          {devices.length > 1 ? (
            <button
              type="button"
              onClick={() => void switchCamera()}
              disabled={!live || busy}
              className={secondaryButton}
            >
              <SwitchIcon className="size-4" />
              {t('switchCamera')}
            </button>
          ) : null}

          {showMirrorToggle ? (
            <button
              type="button"
              onClick={() => setIsMirrored(value => !value)}
              aria-pressed={isMirrored}
              aria-label={t('mirror')}
              className={secondaryButton}
            >
              <MirrorIcon className="size-4" />
              {t('mirror')}
            </button>
          ) : null}
        </div>
      ) : null}

      {recorder.error ? (
        <p
          role="alert"
          className="text-sm text-[var(--rt-color-danger,#dc2626)]"
        >
          {describeWebcamError(recorder.error, t)}
        </p>
      ) : null}

      {showGallery ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[var(--rt-color-foreground,#0f172a)]">
            {t('gallery')}
          </h2>

          {mediaItems.length === 0 ? (
            <p className="text-sm text-[var(--rt-color-foreground-muted,#64748b)]">
              {t('emptyGallery')}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {mediaItems.map(media => (
                <li
                  key={media.id}
                  className="overflow-hidden rounded-[var(--rt-radius-sm,0.25rem)] border border-[var(--rt-color-border,#e2e8f0)] bg-[var(--rt-color-surface,#ffffff)]"
                >
                  <div className="relative aspect-square bg-[#0f172a]">
                    {media.kind === 'photo' ? (
                      <img
                        src={media.url}
                        alt={captureAlt(media, t, locale)}
                        className="size-full object-cover"
                      />
                    ) : (
                      <video
                        src={media.url}
                        muted
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        className="size-full object-cover"
                      />
                    )}
                    {media.kind === 'video' && media.duration ? (
                      <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 text-xs tabular-nums text-white">
                        {formatDuration(media.duration)}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-1 p-1.5">
                    <span className="text-xs tabular-nums text-[var(--rt-color-foreground-muted,#64748b)]">
                      {formatBytes(media.blob.size, locale)}
                    </span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => downloadMedia(media)}
                        aria-label={`${t('download')} ${t(media.kind)}`}
                        title={t('download')}
                        className={iconButton}
                      >
                        <DownloadIcon className="size-4" />
                      </button>
                      {canShareMedia() ? (
                        <button
                          type="button"
                          onClick={() => void handleShare(media)}
                          aria-label={`${t('share')} ${t(media.kind)}`}
                          title={t('share')}
                          className={iconButton}
                        >
                          <ShareIcon className="size-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => removeMedia(media.id)}
                        aria-label={`${t('remove')} ${t(media.kind)}`}
                        title={t('remove')}
                        className={iconButton}
                      >
                        <CrossIcon className="size-4" />
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  )
}
