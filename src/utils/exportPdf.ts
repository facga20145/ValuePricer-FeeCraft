import { jsPDF } from 'jspdf'
import type { CalculatorState, PackageQuote, PriceResult } from '../types'
import { PACKAGE_LABEL } from '../data/packages'
import { formatHours } from './format'
import { buildBreakdown, describeExchangeRate, pppCountry, taxLines, type TaxLines } from './quote'
import { USD_MONEY, type Money } from '../currency/money'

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

export function exportToPdf(
  projectName: string,
  state: CalculatorState,
  result: PriceResult,
  packages: PackageQuote[],
  money: Money = USD_MONEY,
  taxes: TaxLines | null = null,
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { estimatedHours, riskBuffer, valueLevers } = state
  const { suggestedPrice, minPrice, maxPrice, basePrice, valueMultiplier, totalHours, baseHourlyRate } = result
  const breakdown = buildBreakdown(result, money, pppCountry(state))
  const date = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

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
  doc.text(date, RIGHT, 20, { align: 'right' })

  hr(26)

  doc.setFontSize(8)
  doc.setTextColor(...FAINT)
  doc.text('COTIZACIÓN', LEFT, 35)
  doc.text(projectName.toUpperCase(), RIGHT, 35, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(36)
  doc.setTextColor(...INK)
  doc.text(money.format(suggestedPrice), LEFT, 52)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SUB)
  doc.text(`Rango  ${money.format(minPrice)} — ${money.format(maxPrice)}`, LEFT, 60)
  doc.text(`Multiplicador  ×${valueMultiplier}`, RIGHT, 60, { align: 'right' })

  y = 68
  const fx = describeExchangeRate(money)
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

  sectionTitle('OPCIONES', boxHeight)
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
    doc.text(PACKAGE_LABEL[pkg.tier].toUpperCase(), x + PAD, cy)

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
  sectionTitle('DESGLOSE', breakdown.length * BREAKDOWN_STEP + 14)
  breakdown.forEach((item) => (y = row(item.label, item.amount, BREAKDOWN_STEP)))
  hr(y - 2)
  y += 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(taxes ? 'Subtotal' : 'Total', LEFT, y)
  doc.text(money.format(suggestedPrice), RIGHT, y, { align: 'right' })
  y += 9

  // ── Impuestos ───────────────────────────────────────────────
  if (taxes) {
    const lines = taxLines(taxes, money)
    sectionTitle('IMPUESTOS', lines.length * BREAKDOWN_STEP)
    lines.forEach(([text, value]) => (y = row(text, value, BREAKDOWN_STEP)))
    y += 2
  }

  // ── Horas | Factores de valor (dos columnas) ────────────────
  const hoursRows: [string, string][] = [
    ['Horas estimadas',     `${estimatedHours}h`],
    ['Buffer de riesgo',    `+${riskBuffer}%`],
    ['Total con buffer',    formatHours(totalHours)],
    ['Tarifa base',         money.formatRate(baseHourlyRate)],
    ['Coste base (tiempo)', money.format(basePrice)],
  ]
  const levers = [
    { label: 'Impacto al negocio', v: valueLevers.businessImpact },
    { label: 'Valor estratégico',  v: valueLevers.strategicValue },
    { label: 'Urgencia',           v: valueLevers.urgency },
    { label: 'Exclusividad',       v: valueLevers.exclusivity },
  ]
  const DETAIL_STEP = 7.5
  const COL2 = 112
  const BAR_X = 148
  const BAR_W = 26

  ensureSpace(TITLE_HEIGHT + Math.max(hoursRows.length, levers.length) * DETAIL_STEP)
  hr(y)
  label('HORAS', LEFT, y + 9)
  label('FACTORES DE VALOR', COL2, y + 9)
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
      pages > 1 ? `Precio basado en valor, no en horas · ${page}/${pages}` : 'Precio basado en valor, no en horas',
      RIGHT,
      284,
      { align: 'right' },
    )
  }

  doc.save(pdfFileName(projectName))
}

/** "SaaS / Web App" → "cotizacion-saas-web-app.pdf" (sin barras ni tildes). */
export function pdfFileName(projectName: string): string {
  const slug = projectName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `cotizacion${slug ? `-${slug}` : ''}.pdf`
}
