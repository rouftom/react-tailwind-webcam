import { afterEach, describe, expect, mock, test } from 'bun:test'

import { act, cleanup, renderHook } from '@testing-library/react'

import { useWebcam } from '../useWebcam'
import {
  installMediaDevices,
  makeDevice,
  makeStream,
  restoreMediaDevices
} from './helpers'

afterEach(() => {
  cleanup()
  restoreMediaDevices()
})

const settle = () =>
  act(async () => {
    await Bun.sleep(0)
  })

describe('useWebcam', () => {
  test('démarre la caméra, expose le flux et énumère les devices', async () => {
    const fake = makeStream('cam-1')
    const getUserMedia = mock(async () => fake.stream)

    installMediaDevices(getUserMedia)

    const { result } = renderHook(() => useWebcam())

    await act(async () => {
      await result.current.start()
    })

    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'user' },
      audio: false
    })
    expect(result.current.status).toBe('live')
    expect(result.current.stream).toBe(fake.stream)
    expect(result.current.deviceId).toBe('cam-1')
    expect(result.current.devices.map(device => device.deviceId)).toEqual([
      'cam-1',
      'cam-2'
    ])
    expect(result.current.error).toBeNull()
  })

  test('arrêter coupe les pistes et revient à idle', async () => {
    const fake = makeStream('cam-1')

    installMediaDevices(mock(async () => fake.stream))

    const { result } = renderHook(() => useWebcam())

    await act(async () => {
      await result.current.start()
    })

    act(() => {
      result.current.stop()
    })

    expect(fake.videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(result.current.stream).toBeNull()
    expect(result.current.status).toBe('idle')
  })

  test('normalise un refus de permission et prévient onError', async () => {
    const onError = mock(() => {})

    installMediaDevices(
      mock(async () => {
        throw { name: 'NotAllowedError', message: 'denied' }
      })
    )

    const { result } = renderHook(() => useWebcam({ onError }))

    await act(async () => {
      await result.current.start()
    })

    expect(result.current.status).toBe('error')
    expect(result.current.error).toMatchObject({
      code: 'permission-denied',
      name: 'NotAllowedError'
    })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(result.current.stream).toBeNull()
  })

  test('signale l’absence de getUserMedia', async () => {
    const onError = mock(() => {})
    const { result } = renderHook(() => useWebcam({ onError }))

    await act(async () => {
      await result.current.start()
    })

    expect(result.current.isSupported).toBe(false)
    expect(result.current.status).toBe('error')
    expect(result.current.error?.code).toBe('not-supported')
    expect(onError).toHaveBeenCalledTimes(1)
  })

  test('bascule sur la caméra suivante avec un deviceId exact', async () => {
    const calls: MediaStreamConstraints[] = []
    const getUserMedia = mock(async (constraints: MediaStreamConstraints) => {
      calls.push(constraints)

      const exact = constraints.video
        ? (constraints.video as MediaTrackConstraints).deviceId
        : undefined
      const deviceId =
        typeof exact === 'object' && exact
          ? String((exact as { exact: string }).exact)
          : 'cam-1'

      return makeStream(deviceId).stream
    })

    installMediaDevices(getUserMedia, [
      makeDevice('cam-1'),
      makeDevice('cam-2')
    ])

    const { result } = renderHook(() => useWebcam())

    await act(async () => {
      await result.current.start()
    })

    await act(async () => {
      await result.current.switchCamera()
    })

    expect(calls).toHaveLength(2)
    expect(calls[1]).toEqual({
      video: { facingMode: 'user', deviceId: { exact: 'cam-2' } },
      audio: false
    })
    expect(result.current.deviceId).toBe('cam-2')
    expect(result.current.status).toBe('live')
  })

  test('autoStart démarre au montage', async () => {
    const fake = makeStream('cam-1')

    installMediaDevices(mock(async () => fake.stream))

    const { result } = renderHook(() => useWebcam({ autoStart: true }))

    await settle()

    expect(result.current.status).toBe('live')
  })

  test('le démontage arrête les pistes', async () => {
    const fake = makeStream('cam-1')

    installMediaDevices(mock(async () => fake.stream))

    const { result, unmount } = renderHook(() => useWebcam())

    await act(async () => {
      await result.current.start()
    })

    unmount()

    expect(fake.videoTrack.stop).toHaveBeenCalledTimes(1)
  })
})
