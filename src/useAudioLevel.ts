import { useEffect, useState } from 'react'

type AudioContextConstructor = typeof AudioContext

function resolveAudioContext(): AudioContextConstructor | undefined {
  if (typeof AudioContext !== 'undefined') return AudioContext

  const legacy = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor
  }

  return legacy.webkitAudioContext
}

/**
 * Niveau du micro, `0` → `1` (crête sur la forme d'onde).
 *
 * Retourne `0` sans micro, sans `AudioContext` ou quand `enabled` est faux.
 * Le contexte audio est fermé au démontage ou au changement de flux ; la
 * mesure est quantifiée au centième pour ne pas relancer un rendu par frame.
 */
export function useAudioLevel(
  stream: MediaStream | null,
  enabled = true
): number {
  const [level, setLevel] = useState(0)

  useEffect(() => {
    setLevel(0)

    if (!enabled || !stream || stream.getAudioTracks().length === 0) return

    const AudioContextClass = resolveAudioContext()

    if (!AudioContextClass) return

    const context = new AudioContextClass()
    const analyser = context.createAnalyser()
    analyser.fftSize = 512

    const source = context.createMediaStreamSource(stream)
    source.connect(analyser)

    const data = new Uint8Array(analyser.fftSize)
    let frame = 0
    let last = 0

    const tick = () => {
      analyser.getByteTimeDomainData(data)

      let peak = 0

      for (const value of data) {
        peak = Math.max(peak, Math.abs(value - 128) / 128)
      }

      const rounded = Math.round(peak * 100) / 100

      if (rounded !== last) {
        last = rounded
        setLevel(rounded)
      }

      frame = requestAnimationFrame(tick)
    }

    if (typeof requestAnimationFrame === 'function') {
      frame = requestAnimationFrame(tick)
    }

    if (context.state === 'suspended') void context.resume().catch(() => {})

    return () => {
      if (typeof cancelAnimationFrame === 'function')
        cancelAnimationFrame(frame)

      source.disconnect()

      if (context.state !== 'closed') void context.close().catch(() => {})
    }
  }, [stream, enabled])

  return level
}
