import { useCallback, useEffect, useRef, useState } from 'react'
import { loadFallbackTable, loadPriceLevel, type LoadedPriceLevel, type PriceLevelStatus, type PriceLevelTable } from './priceLevels'

/**
 * Lista de países (del JSON incluido) y carga del nivel de precios de un país.
 * La tabla se pide solo cuando `enabled` es true.
 */
export function usePriceLevels(enabled: boolean) {
  const [table, setTable] = useState<PriceLevelTable | null>(null)
  const [status, setStatus] = useState<PriceLevelStatus | 'loading' | null>(null)
  const tableRef = useRef<PriceLevelTable | null>(null)
  const requestId = useRef(0)

  useEffect(() => {
    if (!enabled || tableRef.current) return
    let cancelled = false
    loadFallbackTable()
      .then((t) => {
        tableRef.current = t
        if (!cancelled) setTable(t)
      })
      .catch(() => {
        // Sin la tabla solo se puede usar el país ya guardado.
      })
    return () => {
      cancelled = true
    }
  }, [enabled])

  /** Nivel de precios de un país. Si se pide otro país antes de que termine, devuelve null. */
  const load = useCallback(async (country: string): Promise<LoadedPriceLevel | null> => {
    const id = ++requestId.current
    setStatus('loading')
    const result = await loadPriceLevel(country, { fallback: tableRef.current })
    if (id !== requestId.current) return null
    setStatus(result?.status ?? null)
    return result
  }, [])

  return { table, status, load }
}
