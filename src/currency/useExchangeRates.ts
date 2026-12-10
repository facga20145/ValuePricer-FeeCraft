import { useEffect, useState } from 'react'
import { loadRates, type LoadedRates } from './rates'

/** Tipos de cambio para elegir moneda. null mientras cargan. */
export function useExchangeRates(): LoadedRates | null {
  const [loaded, setLoaded] = useState<LoadedRates | null>(null)

  useEffect(() => {
    let cancelled = false
    loadRates().then((result) => {
      if (!cancelled) setLoaded(result)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return loaded
}
