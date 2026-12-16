import { afterEach, describe, expect, mock, test } from 'bun:test'

import {
  captureFileName,
  capturePhoto,
  createMediaCapture,
  extensionFor,
  pickMimeType,
  supportsMimeType
} from '../media'

const originalMediaRecorder = Object.getOwnPropertyDescriptor(
  globalThis,
  'MediaRecorder'
)
const originalGetContext = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'getContext'
)
const originalToBlob = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'toBlob'
)

afterEach(() => {
  if (originalMediaRecorder) {
    Object.defineProperty(globalThis, 'MediaRecorder', originalMediaRecorder)
  } else {
    Reflect.deleteProperty(globalThis, 'MediaRecorder')
  }

  if (originalGetContext) {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'getContext',
      originalGetContext
    )
  }

  if (originalToBlob) {
    Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', originalToBlob)
  }
})

function installRecorder(types: string[]) {
  const isTypeSupported = mock((type: string) => types.includes(type))

  Object.defineProperty(globalThis, 'MediaRecorder', {
    configurable: true,
    value: { isTypeSupported }
  })

  return isTypeSupported
}

function stubCanvas(drawImage: ReturnType<typeof mock>) {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => ({ drawImage })
  })

  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value: (callback: BlobCallback) => {
      callback(new Blob(['photo'], { type: 'image/jpeg' }))
    }
  })
}

describe('extensionFor', () => {
  test('déduit l’extension du type MIME', () => {
    expect(extensionFor('image/jpeg')).toBe('jpg')
    expect(extensionFor('image/png')).toBe('png')
    expect(extensionFor('video/webm')).toBe('webm')
    expect(extensionFor('video/mp4')).toBe('mp4')
    expect(extensionFor('application/octet-stream')).toBe('bin')
  })
})

describe('createMediaCapture', () => {
  test('nomme le fichier avec la date et l’extension', () => {
    const media = createMediaCapture(
      'photo',
      new Blob(['photo'], { type: 'image/png' })
    )

    media.createdAt = new Date(2026, 11, 16, 14, 32, 7)

    expect(captureFileName(media)).toBe('webcam-2026-12-16-143207.png')
  })

  test('conserve type, dimensions et durée', () => {
    const media = createMediaCapture(
      'video',
      new Blob(['video'], { type: 'video/webm' }),
      { duration: 4200, width: 640, height: 480 }
    )

    expect(media).toMatchObject({
      kind: 'video',
      mimeType: 'video/webm',
      duration: 4200,
      width: 640,
      height: 480
    })
    expect(media.id.startsWith('media-')).toBe(true)
    expect(media.url.startsWith('blob:')).toBe(true)
  })
})

describe('pickMimeType', () => {
  test('sans MediaRecorder, aucun type', () => {
    Reflect.deleteProperty(globalThis, 'MediaRecorder')

    expect(pickMimeType()).toBeUndefined()
    expect(supportsMimeType('video/webm')).toBe(false)
  })

  test('prend le premier type annoncé, Safari en dernier recours', () => {
    installRecorder(['video/mp4'])

    expect(pickMimeType()).toBe('video/mp4')
    expect(supportsMimeType('video/mp4')).toBe(true)
  })

  test('un type préféré non annoncé retombe sur la liste', () => {
    installRecorder(['video/webm'])

    expect(pickMimeType('video/mp4')).toBe('video/webm')
    expect(pickMimeType('video/webm')).toBe('video/webm')
  })
})

describe('capturePhoto', () => {
  test('dessine la frame et renvoie une photo dimensionnée', async () => {
    const drawImage = mock(() => {})
    stubCanvas(drawImage)

    const video = document.createElement('video')
    Object.defineProperty(video, 'videoWidth', { value: 640 })
    Object.defineProperty(video, 'videoHeight', { value: 480 })

    const media = await capturePhoto(video)

    expect(media).toMatchObject({
      kind: 'photo',
      width: 640,
      height: 480,
      mimeType: 'image/jpeg'
    })
    expect(media?.blob.size).toBeGreaterThan(0)
    expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 640, 480)
  })

  test('sans dimensions (métadonnées non chargées), rien n’est capturé', async () => {
    const video = document.createElement('video')

    expect(await capturePhoto(video)).toBeNull()
  })

  test('sans contexte 2D, rien n’est capturé', async () => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => null
    })

    const video = document.createElement('video')
    Object.defineProperty(video, 'videoWidth', { value: 320 })
    Object.defineProperty(video, 'videoHeight', { value: 240 })

    expect(await capturePhoto(video)).toBeNull()
  })
})
