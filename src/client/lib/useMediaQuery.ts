import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof matchMedia !== 'function') return () => {}
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => (typeof matchMedia === 'function' ? matchMedia(query).matches : false),
    () => false,
  )
}

/** Phones and narrow windows use the stacked layout instead of free windows. */
export const COMPACT_QUERY = '(max-width: 639px)'
