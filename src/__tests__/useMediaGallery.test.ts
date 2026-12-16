import { afterEach, describe, expect, mock, test } from 'bun:test'

import { act, cleanup, renderHook } from '@testing-library/react'

import { createMediaCapture } from '../media'
import { revokeMedia, useMediaGallery } from '../useMediaGallery'

const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')

afterEach(() => {
  cleanup()

  if (originalRevoke) {
    Object.defineProperty(URL, 'revokeObjectURL', originalRevoke)
  } else {
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})

function spyRevoke() {
  const revoke = mock((_url: string) => {})

  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revoke
  })

  return revoke
}

const photo = () =>
  createMediaCapture('photo', new Blob(['photo'], { type: 'image/jpeg' }))

describe('useMediaGallery', () => {
  test('ajoute, retire et révoque l’URL au retrait', () => {
    const revoke = spyRevoke()
    const { result } = renderHook(() => useMediaGallery())
    const media = photo()

    act(() => {
      result.current.add(media)
    })

    expect(result.current.items).toEqual([media])

    act(() => {
      result.current.remove(media.id)
    })

    expect(result.current.items).toHaveLength(0)
    expect(revoke).toHaveBeenCalledWith(media.url)
  })

  test('clear vide la galerie et révoque tout', () => {
    const revoke = spyRevoke()
    const first = photo()
    const second = photo()
    const { result } = renderHook(() => useMediaGallery([first]))

    act(() => {
      result.current.add(second)
    })

    act(() => {
      result.current.clear()
    })

    expect(result.current.items).toHaveLength(0)
    expect(revoke).toHaveBeenCalledWith(first.url)
    expect(revoke).toHaveBeenCalledWith(second.url)
  })

  test('revokeMedia ignore une URL vide', () => {
    const revoke = spyRevoke()

    revokeMedia({ ...photo(), url: '' })

    expect(revoke).not.toHaveBeenCalled()
  })
})
