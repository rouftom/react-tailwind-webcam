import { useCallback, useEffect, useRef, useState } from 'react'

import type { MediaCapture, UseMediaGalleryResult } from './types'

/** Révoque l'URL d'objet d'un média, quand le runtime sait le faire. */
export function revokeMedia(item: MediaCapture): void {
  if (
    item.url &&
    typeof URL !== 'undefined' &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    URL.revokeObjectURL(item.url)
  }
}

/**
 * Galerie de médias capturés.
 *
 * Les URL d'objet sont révoquées au retrait, au vidage et au démontage réel. Le
 * démontage passe par une révocation différée : le double montage de
 * `StrictMode` nettoie puis remonte aussitôt, et une révocation immédiate
 * laisserait des vignettes mortes en développement.
 */
export function useMediaGallery(
  initial: readonly MediaCapture[] = []
): UseMediaGalleryResult {
  const [items, setItems] = useState<MediaCapture[]>(() => [...initial])
  const itemsRef = useRef(items)
  itemsRef.current = items
  const pendingRevoke = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (pendingRevoke.current !== null) {
      clearTimeout(pendingRevoke.current)
      pendingRevoke.current = null
    }

    return () => {
      pendingRevoke.current = setTimeout(() => {
        pendingRevoke.current = null

        for (const item of itemsRef.current) revokeMedia(item)
      }, 0)
    }
  }, [])

  const add = useCallback((item: MediaCapture) => {
    setItems(previous => [...previous, item])
  }, [])

  const remove = useCallback((id: string) => {
    setItems(previous => {
      const target = previous.find(item => item.id === id)

      if (target) revokeMedia(target)

      return previous.filter(item => item.id !== id)
    })
  }, [])

  const clear = useCallback(() => {
    setItems(previous => {
      for (const item of previous) revokeMedia(item)

      return []
    })
  }, [])

  return { items, add, remove, clear }
}
