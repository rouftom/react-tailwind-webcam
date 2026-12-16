import { afterEach, describe, expect, test } from 'bun:test'

import { act, cleanup, renderHook } from '@testing-library/react'

import { useMediaRecorder } from '../useMediaRecorder'
import { makeStream } from './helpers'

const originalMediaRecorder = Object.getOwnPropertyDescriptor(
  globalThis,
  'MediaRecorder'
)

class MediaRecorderFake {
  static instances: MediaRecorderFake[] = []
  static isTypeSupported = () => true

  state: 'inactive' | 'recording' = 'inactive'
  mimeType = 'video/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  onerror: ((event: Event) => void) | null = null

  constructor(
    public stream: MediaStream,
    public options?: MediaRecorderOptions
  ) {
    MediaRecorderFake.instances.push(this)
  }

  start() {
    this.state = 'recording'
  }

  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({
      data: new Blob(['video'], { type: this.mimeType })
    })
    this.onstop?.()
  }
}

function installRecorder() {
  MediaRecorderFake.instances = []

  Object.defineProperty(globalThis, 'MediaRecorder', {
    configurable: true,
    value: MediaRecorderFake
  })
}

afterEach(() => {
  cleanup()

  if (originalMediaRecorder) {
    Object.defineProperty(globalThis, 'MediaRecorder', originalMediaRecorder)
  } else {
    Reflect.deleteProperty(globalThis, 'MediaRecorder')
  }
})

describe('useMediaRecorder', () => {
  test('enregistre puis rend un Blob typé', async () => {
    installRecorder()

    const { stream } = makeStream('cam-1')
    const { result } = renderHook(() => useMediaRecorder(stream))

    expect(result.current.isSupported).toBe(true)

    act(() => {
      expect(result.current.start()).toBe(true)
    })

    expect(result.current.isRecording).toBe(true)
    expect(result.current.mimeType).toBe('video/webm')
    expect(MediaRecorderFake.instances[0]?.options).toEqual({
      mimeType: 'video/webm;codecs=vp9'
    })

    const blob = await act(async () => result.current.stop())

    expect(blob).not.toBeNull()
    expect(blob?.type).toBe('video/webm')
    expect(blob?.size).toBeGreaterThan(0)
    expect(result.current.isRecording).toBe(false)
    expect(result.current.elapsed).toBe(0)
  })

  test('sans flux, refus de démarrer avec une cause traduisible', () => {
    installRecorder()

    const { result } = renderHook(() => useMediaRecorder(null))

    act(() => {
      expect(result.current.start()).toBe(false)
    })

    expect(result.current.isRecording).toBe(false)
    expect(result.current.error?.code).toBe('not-supported')
  })

  test('sans MediaRecorder, le hook se déclare non supporté', () => {
    Reflect.deleteProperty(globalThis, 'MediaRecorder')

    const { result } = renderHook(() => useMediaRecorder(null))

    expect(result.current.isSupported).toBe(false)

    act(() => {
      expect(result.current.start()).toBe(false)
    })

    expect(result.current.error?.code).toBe('not-supported')
  })

  test('l’arrêt du flux clôt l’enregistrement en cours', async () => {
    installRecorder()

    const fake = makeStream('cam-1')
    const initialProps: { stream: MediaStream | null } = {
      stream: fake.stream
    }
    const { result, rerender } = renderHook(
      ({ stream }: { stream: MediaStream | null }) => useMediaRecorder(stream),
      { initialProps }
    )

    act(() => {
      result.current.start()
    })

    expect(result.current.isRecording).toBe(true)

    await act(async () => {
      rerender({ stream: null })
      await Bun.sleep(0)
    })

    expect(result.current.isRecording).toBe(false)
    expect(MediaRecorderFake.instances[0]?.state).toBe('inactive')
  })

  test('stop sans enregistrement ne rend rien', async () => {
    installRecorder()

    const { stream } = makeStream('cam-1')
    const { result } = renderHook(() => useMediaRecorder(stream))

    let blob: Blob | null = new Blob([])

    await act(async () => {
      blob = await result.current.stop()
    })

    expect(blob).toBeNull()
  })
})
