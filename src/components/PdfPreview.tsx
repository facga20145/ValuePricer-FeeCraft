import { useEffect, useRef, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { PdfInput } from '../utils/exportPdf'
import { useI18n } from '../i18n'

interface Props {
  id: string
  input: PdfInput
}

const DEBOUNCE_MS = 400

/**
 * Vista previa en vivo del PDF: se regenera (con un pequeño retraso) cada vez
 * que cambia la cotización. Algunos navegadores móviles no muestran PDFs
 * dentro de un iframe, así que también se ofrece abrirlo en una pestaña.
 */
export function PdfPreview({ id, input }: Props) {
  const { t } = useI18n()
  const [url, setUrl] = useState<string | null>(null)
  const latest = useRef(input)
  latest.current = input
  // El PDF depende solo de estos datos: el resto de `input` se deriva de ellos.
  const key = JSON.stringify([input.state, input.projectName, input.t?.locale])

  useEffect(() => {
    let cancelled = false
    let created: string | null = null
    const timer = setTimeout(async () => {
      const { pdfPreviewUrl } = await import('../utils/exportPdf')
      if (cancelled) return
      created = pdfPreviewUrl(latest.current)
      setUrl(created)
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
      // La URL anterior sigue visible hasta que llega la nueva; se libera después.
      if (created) setTimeout(() => URL.revokeObjectURL(created!), 1000)
    }
  }, [key])

  return (
    <section id={id} aria-label={t.summary.preview} className="mt-6">
      {url ? (
        <>
          <iframe
            src={`${url}#toolbar=0&view=FitH`}
            title={t.summary.previewTitle(input.projectName)}
            className="w-full h-[70vh] min-h-[420px] rounded-lg border border-white/10 bg-white"
          />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#bbb] hover:text-white transition-colors"
          >
            <ExternalLink size={12} aria-hidden /> {t.summary.previewOpen}
          </a>
        </>
      ) : (
        <p role="status" className="text-xs text-[#999] py-8 text-center">{t.summary.previewLoading}</p>
      )}
    </section>
  )
}
