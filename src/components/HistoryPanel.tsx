import { useId, useRef, useState } from 'react'
import { Copy, Download, Search, Trash2, Upload } from 'lucide-react'
import { createMoney } from '../currency/money'
import { useI18n } from '../i18n'
import { quoteDate, quoteTitle, searchHistory } from '../utils/history'
import { exportHistoryJson, importHistoryJson, type SavedQuote } from '../utils/storage'

interface Props {
  history: SavedQuote[]
  onLoad: (quote: SavedQuote) => void
  onDuplicate: (quote: SavedQuote) => void
  onRemove: (id: string) => void
  onClear: () => void
  onImported: (history: SavedQuote[]) => void
}

const linkButton = 'inline-flex items-center gap-1.5 text-xs text-[#aaa] hover:text-white transition-colors'

export function HistoryPanel({ history, onLoad, onDuplicate, onRemove, onClear, onImported }: Props) {
  const { t } = useI18n()
  const searchId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const results = searchHistory(history, query, t)

  const handleExport = () => {
    const blob = new Blob([exportHistoryJson(history)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `valuepricer-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleImport = async (file: File | undefined) => {
    if (!file) return
    try {
      const result = importHistoryJson(await file.text())
      onImported(result.history)
      setMessage({ text: t.history.imported(result.added, result.skipped, result.invalid), error: false })
    } catch {
      setMessage({ text: t.history.importError, error: true })
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <section aria-labelledby={`${searchId}-title`} className="bg-[#111] border border-[#262626] rounded-lg p-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 id={`${searchId}-title`} className="text-xs text-[#aaa] uppercase tracking-widest">
          {t.history.title} <span className="text-[#888] normal-case tracking-normal">· {t.history.count(results.length, history.length)}</span>
        </h2>
        <div className="flex items-center gap-4">
          <button type="button" onClick={handleExport} disabled={history.length === 0} className={`${linkButton} disabled:opacity-40`}>
            <Download size={12} aria-hidden /> {t.history.export}
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className={linkButton}>
            <Upload size={12} aria-hidden /> {t.history.import}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => handleImport(e.target.files?.[0])}
          />
        </div>
      </div>

      {message && (
        <p role="status" className={`text-xs mb-3 ${message.error ? 'text-rose-400' : 'text-emerald-400'}`}>{message.text}</p>
      )}

      {history.length > 0 && (
        <>
          <label htmlFor={searchId} className="sr-only">{t.history.search}</label>
          <div className="flex items-center gap-2 h-9 rounded-lg px-3 mb-3 bg-[#1a1a1a] border border-white/[0.08] focus-within:border-white/30">
            <Search size={13} aria-hidden className="text-[#888] shrink-0" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.history.search}
              className="flex-1 min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-[#777]"
            />
          </div>

          {results.length === 0 ? (
            <p className="text-xs text-[#999] py-3">{t.history.noResults}</p>
          ) : (
            <ul className="space-y-1 max-h-[50vh] overflow-y-auto -mx-1 px-1">
              {results.map((quote) => {
                const title = quoteTitle(quote, t)
                return (
                  <li key={quote.id} className="flex items-center gap-1 rounded hover:bg-white/[0.03] transition-colors">
                    <button
                      type="button"
                      onClick={() => onLoad(quote)}
                      className="flex-1 min-w-0 text-left flex justify-between items-center gap-3 px-2 py-2 rounded"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm text-[#ddd] truncate">{title}</span>
                        <span className="block text-xs text-[#999]">
                          {quoteDate(quote, t)} · {quote.state.exchangeRate.currency}
                          {quote.state.ppp.enabled && ` · ${quote.state.ppp.country}`}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-white tabular-nums shrink-0">
                        {createMoney(quote.state.exchangeRate).format(quote.suggestedPrice)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicate(quote)}
                      aria-label={t.history.duplicateLabel(title)}
                      title={t.history.duplicate}
                      className="p-2 rounded text-[#999] hover:text-white transition-colors"
                    >
                      <Copy size={13} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(quote.id)}
                      aria-label={t.history.removeLabel(title)}
                      title={t.history.remove}
                      className="p-2 rounded text-[#999] hover:text-rose-400 transition-colors"
                    >
                      <Trash2 size={13} aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="flex justify-end mt-3">
            <button
              type="button"
              onClick={() => window.confirm(t.history.confirmClear) && onClear()}
              className="text-xs text-[#999] hover:text-rose-400 transition-colors"
            >
              {t.history.clear}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
