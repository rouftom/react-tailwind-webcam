import { afterEach, describe, expect, mock, test } from 'bun:test'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'

import { Webcam } from '../components/Webcam'
import type { MediaCapture } from '../types'
import { installMediaDevices, makeStream, restoreMediaDevices } from './helpers'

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
  cleanup()
  restoreMediaDevices()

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

class MediaRecorderFake {
  static isTypeSupported = () => true

  state: 'inactive' | 'recording' = 'inactive'
  mimeType = 'video/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  onerror: ((event: Event) => void) | null = null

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
  Object.defineProperty(globalThis, 'MediaRecorder', {
    configurable: true,
    value: MediaRecorderFake
  })
}

function stubCanvas() {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => ({ drawImage: () => {} })
  })

  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value: (callback: BlobCallback) => {
      callback(new Blob(['photo'], { type: 'image/jpeg' }))
    }
  })
}

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
    await Bun.sleep(0)
  })
}

async function startCamera(name = 'Démarrer la caméra') {
  await click(name)
}

/**
 * `color-contrast` est désactivé : happy-dom ne calcule ni peinture ni ratio.
 * Les contrastes sont tenus par les tokens `--rt-*`, testés dans core.
 */
const audit = async (node: HTMLElement) => {
  const results = await axe.run(node, {
    rules: { 'color-contrast': { enabled: false } }
  })

  return results.violations.map(violation => ({
    id: violation.id,
    nodes: violation.nodes.map(node => node.target.join(' '))
  }))
}

describe('Webcam', () => {
  test('parle anglais par défaut, comme le reste de la gamme', () => {
    installMediaDevices(mock(async () => makeStream().stream))

    render(<Webcam />)

    expect(screen.getByRole('button', { name: 'Start camera' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeDefined()
    expect(screen.getByText('Gallery')).toBeDefined()
    expect(screen.getByText('No media captured yet')).toBeDefined()
    expect(screen.getByRole('group', { name: 'Camera' })).toBeDefined()
  })

  test('suit la prop locale', () => {
    installMediaDevices(mock(async () => makeStream().stream))
    installRecorder()

    render(<Webcam locale="fr" />)

    expect(
      screen.getByRole('button', { name: 'Démarrer la caméra' })
    ).toBeDefined()
    expect(
      screen.getByRole('button', { name: 'Prendre une photo' })
    ).toBeDefined()
    expect(
      screen.getByRole('button', { name: 'Enregistrer une vidéo' })
    ).toBeDefined()
    expect(screen.getByText('Aucun média capturé')).toBeDefined()
  })

  test('démarre puis arrête la caméra', async () => {
    const fake = makeStream('cam-1')

    installMediaDevices(mock(async () => fake.stream))

    render(<Webcam locale="fr" />)

    await startCamera()

    expect(screen.getByRole('status').textContent).toBe('Caméra active')
    expect(
      screen
        .getByRole('button', { name: 'Prendre une photo' })
        .hasAttribute('disabled')
    ).toBe(false)

    await click('Arrêter la caméra')

    expect(fake.videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status').textContent).toBe('Caméra arrêtée')
  })

  test('affiche un refus de permission et propose de réessayer', async () => {
    installMediaDevices(
      mock(async () => {
        throw { name: 'NotAllowedError', message: 'denied' }
      })
    )

    render(<Webcam locale="fr" />)

    await startCamera()

    expect(screen.getByRole('alert').textContent).toContain(
      'L’accès à la caméra a été refusé.'
    )
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeDefined()
  })

  test('signale un navigateur sans getUserMedia', () => {
    render(<Webcam locale="fr" />)

    expect(screen.getByRole('alert').textContent).toContain(
      'Ce navigateur ne prend pas en charge la caméra.'
    )
  })

  test('capture une photo et la retire de la galerie', async () => {
    const fake = makeStream('cam-1')
    const onCapture = mock((_media: MediaCapture) => {})

    installMediaDevices(mock(async () => fake.stream))
    stubCanvas()

    render(<Webcam locale="fr" onCapture={onCapture} />)

    await startCamera()

    const video = document.querySelector('video')!
    Object.defineProperty(video, 'videoWidth', { value: 640 })
    Object.defineProperty(video, 'videoHeight', { value: 480 })

    await click('Prendre une photo')

    expect(onCapture).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('img', { name: /Photo/ })).toBeDefined()
    expect(
      screen.getByRole('button', { name: 'Télécharger Photo' })
    ).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Retirer Photo' }))

    expect(screen.queryByRole('img', { name: /Photo/ })).toBeNull()
    expect(screen.getByText('Aucun média capturé')).toBeDefined()
  })

  test('enregistre une vidéo et l’ajoute à la galerie', async () => {
    const fake = makeStream('cam-1')
    const onCapture = mock((_media: MediaCapture) => {})

    installMediaDevices(mock(async () => fake.stream))
    installRecorder()

    render(<Webcam locale="fr" onCapture={onCapture} />)

    await startCamera()
    await click('Enregistrer une vidéo')

    const stopButton = screen.getByRole('button', {
      name: 'Arrêter l’enregistrement'
    })

    expect(stopButton.getAttribute('aria-pressed')).toBe('true')

    await click('Arrêter l’enregistrement')

    expect(onCapture).toHaveBeenCalledTimes(1)
    expect(onCapture.mock.calls[0]?.[0]).toMatchObject({ kind: 'video' })
    expect(document.querySelector('ul video')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Retirer Vidéo' })).toBeDefined()
    expect(
      screen.getByRole('button', { name: 'Enregistrer une vidéo' })
    ).toBeDefined()
  })

  test('passe l’audit axe (contraste excepté)', async () => {
    installMediaDevices(mock(async () => makeStream().stream))

    const { container } = render(<Webcam locale="fr" title="Ma caméra" />)

    expect(await audit(container)).toEqual([])
  })
})
