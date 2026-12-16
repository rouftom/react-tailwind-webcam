import { describe, expect, test } from 'bun:test'

import { toWebcamError, unsupportedError } from '../errors'
import type { WebcamErrorCode } from '../types'

const names: Array<[string, WebcamErrorCode]> = [
  ['NotAllowedError', 'permission-denied'],
  ['PermissionDeniedError', 'permission-denied'],
  ['SecurityError', 'permission-denied'],
  ['NotFoundError', 'not-found'],
  ['DevicesNotFoundError', 'not-found'],
  ['OverconstrainedError', 'overconstrained'],
  ['NotReadableError', 'in-use'],
  ['TrackStartError', 'in-use'],
  ['NotSupportedError', 'not-supported'],
  ['TypeError', 'not-supported']
]

describe('toWebcamError', () => {
  for (const [name, code] of names) {
    test(`${name} → ${code}`, () => {
      expect(toWebcamError({ name, message: 'x' })).toEqual({
        code,
        name,
        message: 'x'
      })
    })
  }

  test('un nom inconnu devient unknown', () => {
    expect(toWebcamError({ name: 'WeirdError', message: '?' }).code).toBe(
      'unknown'
    )
  })

  test('une valeur non-objet reste lisible', () => {
    expect(toWebcamError('boom')).toEqual({
      code: 'unknown',
      name: 'Error',
      message: 'boom'
    })
  })

  test('unsupportedError est une cause not-supported', () => {
    expect(unsupportedError('pas de getUserMedia')).toEqual({
      code: 'not-supported',
      name: 'NotSupportedError',
      message: 'pas de getUserMedia'
    })
  })
})
