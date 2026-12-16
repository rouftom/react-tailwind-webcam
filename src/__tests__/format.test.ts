import { describe, expect, test } from 'bun:test'

import { formatBytes, formatDuration } from '../format'

describe('formatBytes', () => {
  test('unités courtes, base 1024, séparateurs localisés', () => {
    expect(formatBytes(0, 'fr-FR')).toBe('0 B')
    expect(formatBytes(999, 'fr-FR')).toBe('999 B')
    expect(formatBytes(1024, 'fr-FR')).toBe('1 kB')
    expect(formatBytes(1536, 'fr-FR')).toBe('1,5 kB')
    expect(formatBytes(5 * 1024 * 1024, 'fr-FR')).toBe('5 MB')
    expect(formatBytes(1536, 'en')).toBe('1.5 kB')
  })

  test('une valeur invalide donne une chaîne vide', () => {
    expect(formatBytes(Number.NaN)).toBe('')
    expect(formatBytes(-1)).toBe('')
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('')
  })
})

describe('formatDuration', () => {
  test('format chronomètre', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(7000)).toBe('0:07')
    expect(formatDuration(65_000)).toBe('1:05')
    expect(formatDuration(3_600_000)).toBe('1:00:00')
    expect(formatDuration(3_909_000)).toBe('1:05:09')
  })

  test('les valeurs négatives ou invalides retombent sur 0:00', () => {
    expect(formatDuration(-5)).toBe('0:00')
    expect(formatDuration(Number.NaN)).toBe('0:00')
  })
})
