const SIZE_UNITS = ['B', 'kB', 'MB', 'GB', 'TB'] as const

/**
 * Taille lisible (`1,5 MB` en français, `1.5 MB` en anglais).
 *
 * Même contrat que `formatBytes` de l'uploader : base 1024, unités invariantes,
 * seuls les séparateurs suivent la locale. Le doublon est assumé - la webcam ne
 * dépend pas de l'uploader et le helper viendra dans `@rouftomb/core` s'il
 * grossit.
 */
export function formatBytes(bytes: number, locale?: string): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''

  let value = bytes
  let unit = 0

  while (value >= 1024 && unit < SIZE_UNITS.length - 1) {
    value /= 1024
    unit += 1
  }

  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === 0 || value >= 10 ? 0 : 1
  })

  return `${formatter.format(value)} ${SIZE_UNITS[unit]}`
}

/**
 * Durée d'enregistrement (`0:07`, `1:05:09`).
 *
 * Format chronomètre, pas une durée localisée : c'est ce qu'on attend d'un
 * compteur d'enregistrement. Les millisecondes négatives ou invalides donnent
 * `0:00`.
 */
export function formatDuration(milliseconds: number): string {
  const totalSeconds =
    Number.isFinite(milliseconds) && milliseconds > 0
      ? Math.floor(milliseconds / 1000)
      : 0

  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')

  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`
}
