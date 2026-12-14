import { jsPDF } from 'jspdf'
import type { CalculatorState, PackageQuote, PriceResult } from '../types'
import { LEVER_ORDER } from '../data/levers'
import { es, type Messages } from '../i18n'
import { formatHours } from './format'
import { buildBreakdown, describeExchangeRate, quoteContext, taxLines, type TaxLines } from './quote'

const PAGE_TOP = 25
const CONTENT_BOTTOM = 268
const LEFT = 20
const RIGHT = 190
const WIDTH = RIGHT - LEFT

type Rgb = readonly [number, number, number]

const INK:    Rgb = [15, 15, 15]
const SUB:    Rgb = [80, 80, 80]
const FAINT:  Rgb = [160, 160, 160]
const RULE_C: Rgb = [230, 230, 230]

export interface PdfInput {
  projectName: string
  state: CalculatorState
  result: PriceResult
  packages: PackageQuote[]
  taxes?: TaxLines | null
  t?: Messages
  /** Fecha impresa en el encabezado (por defecto, hoy). */
  date?: Date
}

/** Arma el PDF de la cotización (A4). Lo usan la descarga y la vista previa. */
export function buildPdf({ projectName, state, result, packages, taxes = null, t = es, date = new Date() }: PdfInput): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const ctx = quoteContext(state, t)
  const { money } = ctx
  const { estimatedHours, riskBuffer, valueLevers } = state
  const { suggestedPrice, minPrice, maxPrice, basePrice, valueMultiplier, totalHours, baseHourlyRate } = result
  const breakdown = buildBreakdown(result, ctx)
  const dateText = date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' })
  doc.setProperties({ title: t.quote.proposal.title(projectName), creator: 'ValuePricer · FeeCraft' })

  let y = 0

  const hr = (atY: number) => {
    doc.setDrawColor(...RULE_C)
    doc.setLineWidth(0.3)
    doc.line(LEFT, atY, RIGHT, atY)
  }

  /** Salta de página si lo que sigue (de alto `height`) no entra. */
  const ensureSpace = (height: number) => {
    if (y + height <= CONTENT_BOTTOM) return
    doc.addPage()
    y = PAGE_TOP
  }

  const TITLE_HEIGHT = 17

  const label = (text: string, x: number, atY: number) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...FAINT)
    doc.text(text, x, atY)
  }

  /** Título de sección. Reserva espacio para que la sección no quede partida. */
  const sectionTitle = (text: string, contentHeight: number) => {
    ensureSpace(TITLE_HEIGHT + contentHeight)
    hr(y)
    label(text, LEFT, y + 9)
    y += TITLE_HEIGHT
  }

  const row = (text: string, value: string, step: number, x0 = LEFT, x1 = RIGHT, atY = y) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SUB)
    doc.text(text, x0, atY)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...INK)
    doc.text(value, x1, atY, { align: 'right' })
    return atY + step
  }

  // ── Encabezado ──────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...INK)
  doc.text('ValuePricer', LEFT, 20)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SUB)
  doc.text(dateText, RIGHT, 20, { align: 'right' })

  hr(26)

  doc.setFontSize(8)
  doc.setTextColor(...FAINT)
  doc.text(t.pdf.quote, LEFT, 35)
  doc.text(projectName.toUpperCase(), RIGHT, 35, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(36)
  doc.setTextColor(...INK)
  doc.text(money.format(suggestedPrice), LEFT, 52)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SUB)
  doc.text(`${t.pdf.range}  ${money.format(minPrice)} — ${money.format(maxPrice)}`, LEFT, 60)
  doc.text(`${t.pdf.multiplier}  ×${valueMultiplier}`, RIGHT, 60, { align: 'right' })

  y = 68
  const fx = describeExchangeRate(money, t)
  if (fx) {
    doc.setFontSize(7.5)
    doc.setTextColor(...FAINT)
    doc.text(fx, LEFT, 65)
    y = 71
  }

  // ── Opciones (3 columnas) ───────────────────────────────────
  const GAP = 5
  const colWidth = (WIDTH - GAP * (packages.length - 1)) / packages.length
  const PAD = 4
  const LINE = 4.2

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  // Una columna nunca puede ser más alta que una página: se recorta con "…".
  const maxLines = Math.floor((CONTENT_BOTTOM - PAGE_TOP - 12 - PAD * 2 - 22) / LINE)
  const columns = packages.map((pkg) => {
    const all = pkg.deliverables.flatMap((d) => doc.splitTextToSize(`• ${d}`, colWidth - PAD * 2) as string[])
    return { pkg, lines: all.length > maxLines ? [...all.slice(0, maxLines - 1), '…'] : all }
  })
  const tallest = Math.max(...columns.map((c) => c.lines.length))
  const boxHeight = PAD + 22 + tallest * LINE + PAD

  sectionTitle(t.pdf.options, boxHeight)
  const boxTop = y - 3

  columns.forEach(({ pkg, lines }, i) => {
    const x = LEFT + i * (colWidth + GAP)
    const highlighted = pkg.tier === 'recommended'

    doc.setDrawColor(...(highlighted ? INK : RULE_C))
    doc.setLineWidth(highlighted ? 0.5 : 0.3)
    doc.roundedRect(x, boxTop, colWidth, boxHeight, 2, 2, 'S')

    let cy = boxTop + PAD + 4
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...(highlighted ? INK : FAINT))
    doc.text(t.packages.labels[pkg.tier].toUpperCase(), x + PAD, cy)

    cy += 9
    doc.setFontSize(16)
    doc.setTextColor(...INK)
    doc.text(money.format(pkg.price), x + PAD, cy)

    cy += 9
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SUB)
    lines.forEach((line) => {
      doc.text(line, x + PAD, cy)
      cy += LINE
    })
  })

  y = boxTop + boxHeight + 8

  // ── Desglose ────────────────────────────────────────────────
  const BREAKDOWN_STEP = 8
  sectionTitle(t.pdf.breakdown, breakdown.length * BREAKDOWN_STEP + 14)
  breakdown.forEach((item) => (y = row(item.label, item.amount, BREAKDOWN_STEP)))
  hr(y - 2)
  y += 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(taxes ? t.taxes.subtotal : t.taxes.total, LEFT, y)
  doc.text(money.format(suggestedPrice), RIGHT, y, { align: 'right' })
  y += 9

  // ── Impuestos ───────────────────────────────────────────────
  if (taxes) {
    const lines = taxLines(taxes, ctx)
    sectionTitle(t.pdf.taxes, lines.length * BREAKDOWN_STEP)
    lines.forEach(([text, value]) => (y = row(text, value, BREAKDOWN_STEP)))
    y += 2
  }

  // ── Horas | Factores de valor (dos columnas) ────────────────
  const hoursRows: [string, string][] = [
    [t.pdf.estimatedHours,  `${estimatedHours}h`],
    [t.pdf.riskBuffer,      `+${riskBuffer}%`],
    [t.pdf.totalWithBuffer, formatHours(totalHours)],
    [t.pdf.baseRate,        money.formatRate(baseHourlyRate)],
    [t.pdf.baseCost,        money.format(basePrice)],
  ]
  const levers = LEVER_ORDER.map((key) => ({ label: t.levers.items[key].label, v: valueLevers[key] }))
  const DETAIL_STEP = 7.5
  const COL2 = 112
  const BAR_X = 148
  const BAR_W = 26

  ensureSpace(TITLE_HEIGHT + Math.max(hoursRows.length, levers.length) * DETAIL_STEP)
  hr(y)
  label(t.pdf.hours, LEFT, y + 9)
  label(t.pdf.valueFactors, COL2, y + 9)
  y += TITLE_HEIGHT

  let leftY = y
  hoursRows.forEach(([text, value]) => (leftY = row(text, value, DETAIL_STEP, LEFT, COL2 - 10, leftY)))

  let rightY = y
  levers.forEach((lever) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SUB)
    doc.text(lever.label, COL2, rightY)

    doc.setFillColor(...RULE_C)
    doc.rect(BAR_X, rightY - 2.5, BAR_W, 1.6, 'F')
    doc.setFillColor(...INK)
    doc.rect(BAR_X, rightY - 2.5, (BAR_W * lever.v) / 5, 1.6, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...INK)
    doc.text(`${lever.v} / 5`, RIGHT, rightY, { align: 'right' })
    rightY += DETAIL_STEP
  })
  y = Math.max(leftY, rightY)

  // ── Pie de página en todas las páginas ──────────────────────
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    hr(277)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...FAINT)
    doc.text('ValuePricer · FeeCraft', LEFT, 284)
    doc.text(
      pages > 1 ? `${t.app.tagline} · ${page}/${pages}` : t.app.tagline,
      RIGHT,
      284,
      { align: 'right' },
    )
  }

  return doc
}

/** Descarga el PDF de la cotización. */
export function exportToPdf(input: PdfInput) {
  buildPdf(input).save(pdfFileName(input.projectName, input.t))
}

/** URL temporal (blob:) del PDF, para la vista previa. Hay que liberarla con URL.revokeObjectURL. */
export function pdfPreviewUrl(input: PdfInput): string {
  return URL.createObjectURL(buildPdf(input).output('blob'))
}

/** "SaaS / Web App" → "cotizacion-saas-web-app.pdf" (sin barras ni tildes). */
export function pdfFileName(projectName: string, t: Messages = es): string {
  const slug = projectName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${t.pdf.fileName}${slug ? `-${slug}` : ''}.pdf`
}
