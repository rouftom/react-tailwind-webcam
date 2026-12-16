import { mock } from 'bun:test'

export function makeTrack(deviceId = 'cam-1') {
  return {
    kind: 'video',
    readyState: 'live',
    stop: mock(() => {}),
    getSettings: () => ({ deviceId }) as MediaTrackSettings
  }
}

export interface FakeStream {
  stream: MediaStream
  videoTrack: ReturnType<typeof makeTrack>
  audioTrack: ReturnType<typeof makeTrack> | null
}

/** Faux `MediaStream` : happy-dom n'implémente pas les pistes. */
export function makeStream(deviceId = 'cam-1', audio = false): FakeStream {
  const videoTrack = makeTrack(deviceId)
  const audioTrack = audio ? makeTrack(deviceId) : null
  const tracks = audioTrack ? [videoTrack, audioTrack] : [videoTrack]

  return {
    stream: {
      getTracks: () => tracks,
      getVideoTracks: () => [videoTrack],
      getAudioTracks: () => (audioTrack ? [audioTrack] : [])
    } as unknown as MediaStream,
    videoTrack,
    audioTrack
  }
}

export function makeDevice(
  deviceId: string,
  label = `Camera ${deviceId}`
): MediaDeviceInfo {
  return {
    deviceId,
    kind: 'videoinput',
    label,
    groupId: 'group-1'
  } as MediaDeviceInfo
}

let savedDescriptor: PropertyDescriptor | undefined
let saved = false

/**
 * Installe `navigator.mediaDevices` pour un test.
 *
 * `getUserMedia` est fourni par le test : il décide du flux, de l'échec et des
 * contraintes observées. `enumerateDevices` renvoie les caméras fournies.
 */
export function installMediaDevices(
  getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>,
  devices: MediaDeviceInfo[] = [makeDevice('cam-1'), makeDevice('cam-2')]
): void {
  if (!saved) {
    savedDescriptor = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
    saved = true
  }

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia,
      enumerateDevices: mock(async () => devices)
    }
  })
}

/** Rend à `navigator.mediaDevices` son état d'avant le test. */
export function restoreMediaDevices(): void {
  if (!saved) return

  if (savedDescriptor) {
    Object.defineProperty(navigator, 'mediaDevices', savedDescriptor)
  } else {
    Reflect.deleteProperty(navigator, 'mediaDevices')
  }

  savedDescriptor = undefined
  saved = false
}
