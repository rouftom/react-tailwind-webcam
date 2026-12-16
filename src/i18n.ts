import { useContext, useMemo } from 'react'

import {
  createTranslator,
  getWebcamMessages,
  TranslatorContext
} from '@rouftomb/core'
import type { MessageOverrides, Translator } from '@rouftomb/core'

/**
 * Traducteur de la webcam, hors React.
 *
 * Les clés de la webcam sont fusionnées avec celles du calendrier fournies par
 * `createTranslator` ; les `overrides` de l'appelant gagnent sur les deux.
 *
 * ```ts
 * const t = createWebcamTranslator('fr')
 * t('capture') // « Prendre une photo »
 * ```
 */
export function createWebcamTranslator(
  locale?: string,
  overrides: MessageOverrides = {}
): Translator {
  return createTranslator(locale, {
    ...(getWebcamMessages(locale) as unknown as MessageOverrides),
    ...overrides
  })
}

/**
 * Traducteur de la webcam dans un composant.
 *
 * Trois niveaux, dans cet ordre : le traducteur fourni par l'application
 * (`TranslatorContext`), le dictionnaire webcam, puis la clé brute.
 */
export function useWebcamTranslator(
  locale?: string,
  overrides?: MessageOverrides
): Translator {
  const provided = useContext(TranslatorContext)

  return useMemo(() => {
    const fallback = createWebcamTranslator(locale, overrides)

    if (!provided) return fallback

    return (key, values) => {
      const value = provided(key, values)

      return value === key ? fallback(key, values) : value
    }
  }, [provided, locale, overrides])
}
