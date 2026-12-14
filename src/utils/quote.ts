import { calculatePrice, computePackages, computeTaxes, NEGOTIATION_RANGE, type TaxBreakdown } from '../pricing'
import { taxPreset } from '../data/taxPresets'
import { createMoney, USD_MONEY, type Money } from '../currency/money'
import { BASE_CURRENCY } from '../currency/currencies'
import { countryName } from '../ppp/countries'
import { es, type Messages } from '../i18n'
import type { CalculatorState, PackageQuote, PriceFactor, PriceResult, PriceWarning, ProjectType } from '../types'
import { formatHours, formatSignedPercent } from './format'

/**
 * Con qué se arman los textos de una cotización: moneda, idioma y país del
 * ajuste PPP (null si no se ajusta). Todo es opcional: por defecto USD y español.
 */
export interface QuoteContext {
  money: Money
  t: Messages
  country: string | null
}

const DEFAULT_CONTEXT: QuoteContext = { money: USD_MONEY, t: es, country: null }
const withDefaults = (ctx: Partial<QuoteContext>): QuoteContext => ({ ...DEFAULT_CONTEXT, ...ctx })

/** Money de la cotización: su moneda y su tipo de cambio congelado. */
export function moneyFromState(state: CalculatorState): Money {
  return createMoney(state.exchangeRate)
}

/** Nombre del tipo de proyecto en el idioma actual (o el guardado si no se conoce el id). */
export function projectTypeName(type: ProjectType, t: Messages = es): string {
  return t.projectTypes.types[type.id]?.name ?? type.name
}

/**
 * Adapta el estado del wizard a la entrada del motor de precios.
 * El motor trabaja en USD: el valor para el cliente se convierte.
 */
export function priceFromState(state: CalculatorState): PriceResult | null {
  if (!state.projectType) return null
  return calculatePrice({
    baseHourlyRate: state.projectType.baseHourlyRate,
    estimatedHours: state.estimatedHours,
    riskBuffer: state.riskBuffer,
    valueLevers: state.valueLevers,
    clientValue: state.clientValue === null ? null : state.clientValue / state.exchangeRate.rate,
    valueShare: state.valueShare,
    priceLevel: state.ppp.enabled ? state.ppp.priceLevel : undefined,
  })
}

/** País del ajuste PPP, o null si no se ajusta. */
export function pppCountry(state: CalculatorState): string | null {
  return state.ppp.enabled ? state.ppp.country : null
}

/** Contexto de textos de una cotización: su moneda y su país, en el idioma dado. */
export function quoteContext(state: CalculatorState, t: Messages = es): QuoteContext {
  return { money: moneyFromState(state), t, country: pppCountry(state) }
}

/** Los tres paquetes con su precio (USD), a partir del precio sugerido. */
export function packagesFromState(state: CalculatorState, result: PriceResult): PackageQuote[] {
  return computePackages(result.suggestedPrice, result.profitabilityFloor, state.packages)
}

export interface TaxLines extends TaxBreakdown {
  vatLabel: string
  vatRate: number
  withholdingLabel: string
  withholdingRate: number
}

/** Impuestos sobre el precio sugerido, en la moneda de la cotización. null si están desactivados. */
export function taxesFromState(
  state: CalculatorState,
  result: PriceResult,
  ctx: Partial<QuoteContext> = {},
): TaxLines | null {
  if (!state.tax.enabled) return null
  const { money, t } = withDefaults({ money: moneyFromState(state), ...ctx })
  const preset = taxPreset(state.tax.country)
  return {
    ...computeTaxes(money.toLocal(result.suggestedPrice), state.tax),
    vatLabel: preset.vatLabel,
    vatRate: state.tax.vatRate,
    withholdingLabel: t.taxes.withholdingLabels[preset.id] ?? t.taxes.withholding,
    withholdingRate: state.tax.withholdingRate,
  }
}

export interface BreakdownLine {
  label: string
  /** Monto ya formateado; los ajustes llevan signo. */
  amount: string
  isAdjustment: boolean
  /** Monto en la moneda de la cotización. */
  amountValue: number
}

function locationLabel(factor: number, { t, country }: QuoteContext): string {
  return t.quote.location(country ? countryName(country, t.locale) : null, factor)
}

/**
 * Líneas del desglose, compartidas por la UI, el PDF y el texto copiable.
 * Cada línea se convierte como diferencia de totales convertidos, así la
 * suma coincide con el precio sugerido en cualquier moneda.
 */
export function buildBreakdown(result: PriceResult, context: Partial<QuoteContext> = {}): BreakdownLine[] {
  const ctx = withDefaults(context)
  const { money, t } = ctx
  const base = money.toLocal(result.basePrice)
  const levered = money.toLocal(result.basePrice + result.valueAdjustment)
  const effort = money.toLocal(result.effortPrice)
  const suggested = money.toLocal(result.suggestedPrice)
  const signed = (local: number) => `${local > 0 ? '+' : ''}${money.formatLocal(local)}`
  const adjustment = (label: string, amountValue: number): BreakdownLine => ({
    label,
    amount: signed(amountValue),
    isAdjustment: true,
    amountValue,
  })

  const lines: BreakdownLine[] = [
    {
      label: `${formatHours(result.totalHours)} × ${money.formatRate(result.baseHourlyRate)}`,
      amount: money.formatLocal(base),
      isAdjustment: false,
      amountValue: base,
    },
    adjustment(t.quote.multiplier(result.valueMultiplier), levered - base),
  ]

  if (result.locationAdjustment !== 0) {
    lines.push(adjustment(locationLabel(result.locationFactor, ctx), effort - levered))
  }

  const valueFactor = result.factors.find((f) => f.kind === 'valuePricing')
  if (valueFactor) {
    lines.push(adjustment(t.quote.valuePricing(valueFactor.valueShare, money.format(valueFactor.clientValue)), suggested - effort))
  }

  return lines
}

export interface FactorLine {
  label: string
  /** "+18%" */
  percent: string
  /** "+$302" */
  amount: string
  direction: 'up' | 'down' | 'neutral'
}

function factorLabel(factor: PriceFactor, ctx: QuoteContext): string {
  const { t, money } = ctx
  switch (factor.kind) {
    case 'riskBuffer':
      return t.quote.riskBuffer(factor.bufferPercent)
    case 'lever':
      return `${t.levers.items[factor.lever].label} · ${t.levers.levels[factor.level]}`
    case 'location':
      return locationLabel(factor.factor, ctx) + t.quote.locationLevel(Math.round(factor.priceLevel * 100))
    case 'valuePricing':
      return t.quote.valuePricing(factor.valueShare, money.format(factor.clientValue))
  }
}

/** Desglose explicativo: qué subió o bajó el precio y en cuánto. */
export function explainFactors(result: PriceResult, context: Partial<QuoteContext> = {}): FactorLine[] {
  const ctx = withDefaults(context)
  return result.factors.map((factor) => ({
    label: factorLabel(factor, ctx),
    percent: formatSignedPercent(factor.percent),
    amount: ctx.money.formatSigned(factor.amount),
    direction: factor.amount > 0 ? 'up' : factor.amount < 0 ? 'down' : 'neutral',
  }))
}

/** Nota cuando se indicó valor para el cliente pero no superó al precio por esfuerzo. */
export function valuePricingNote(result: PriceResult, context: Partial<QuoteContext> = {}): string | null {
  if (result.valuePrice === null || result.pricingMethod !== 'effort') return null
  const { t, money } = withDefaults(context)
  return t.quote.valueNote(money.format(result.valuePrice), money.format(result.effortPrice))
}

export function describeWarning(warning: PriceWarning, context: Partial<QuoteContext> = {}): string {
  const { t, money } = withDefaults(context)
  switch (warning.kind) {
    case 'priceBelowFloor':
      return t.quote.priceBelowFloor(money.format(warning.price), money.format(warning.floor))
    case 'rangeBelowFloor':
      return t.quote.rangeBelowFloor(money.format(warning.minPrice), money.format(warning.floor))
  }
}

/** "09/12/2026" (es) o "12/09/2026" (en) a partir de "2026-12-09". */
export function formatRateDate(isoDate: string, t: Messages = es): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || Number.isNaN(date.getTime())) return isoDate
  return date.toLocaleDateString(t.locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
}

/** "1 USD = 3.4658 PEN (tipo de cambio del 09/12/2026)", o null en USD. */
export function describeExchangeRate(money: Money, t: Messages = es): string | null {
  if (money.currency === BASE_CURRENCY) return null
  const rate = money.rate.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return t.quote.exchangeRate(BASE_CURRENCY, rate, money.currency, money.date ? formatRateDate(money.date, t) : null)
}

/**
 * Posición del precio sugerido dentro del rango (0–100) y % que se puede
 * bajar sin salir de él. Se calcula sobre los montos redondeados.
 */
export function negotiationStats(result: PriceResult) {
  const { suggestedPrice, minPrice, maxPrice, profitabilityFloor } = result
  const span = maxPrice - minPrice
  const toPosition = (price: number) => (span > 0 ? ((price - minPrice) / span) * 100 : 50)
  return {
    positionPercent: toPosition(suggestedPrice),
    /** Posición del piso dentro del rango, o null si queda fuera de él. */
    floorPositionPercent:
      profitabilityFloor > minPrice && profitabilityFloor <= maxPrice ? toPosition(profitabilityFloor) : null,
    marginProtected:
      suggestedPrice > 0
        ? Math.round(((suggestedPrice - minPrice) / suggestedPrice) * 100)
        : Math.round(NEGOTIATION_RANGE * 100),
  }
}

/** Líneas de impuestos para el cliente (sin el neto del freelancer). */
export function taxLines(taxes: TaxLines, context: Partial<QuoteContext> = {}): [string, string][] {
  const { t, money } = withDefaults(context)
  const lines: [string, string][] = [
    [t.taxes.subtotal, money.formatLocal(taxes.subtotal)],
    [`${taxes.vatLabel} (${taxes.vatRate}%)`, money.formatLocal(taxes.vat)],
    [t.taxes.total, money.formatLocal(taxes.totalForClient)],
  ]
  if (taxes.withholding > 0) {
    lines.push(
      [`${taxes.withholdingLabel} (${taxes.withholdingRate}%)`, `-${money.formatLocal(taxes.withholding)}`],
      [t.taxes.clientPays, money.formatLocal(taxes.clientPays)],
    )
  }
  return lines
}

function packageLines(packages: PackageQuote[], { t, money }: QuoteContext): string[] {
  return packages.flatMap((pkg) => [
    `${t.packages.labels[pkg.tier]} — ${money.format(pkg.price)}`,
    ...pkg.deliverables.map((d) => `  • ${d}`),
    ``,
  ])
}

export interface ProposalOptions extends Partial<QuoteContext> {
  taxes?: TaxLines | null
}

export function buildProposalText(
  projectName: string,
  riskBuffer: number,
  result: PriceResult,
  packages: PackageQuote[],
  { taxes = null, ...context }: ProposalOptions = {},
): string {
  const ctx = withDefaults(context)
  const { money, t } = ctx
  const p = t.quote.proposal
  const fx = describeExchangeRate(money, t)
  return [
    p.title(projectName),
    ``,
    `${p.suggested}: ${money.format(result.suggestedPrice)}`,
    `${p.range}: ${money.format(result.minPrice)} — ${money.format(result.maxPrice)}`,
    ...(fx ? [fx] : []),
    ``,
    p.options,
    ``,
    ...packageLines(packages, ctx),
    p.breakdown,
    ...buildBreakdown(result, ctx).map((line) => `  • ${line.label}: ${line.amount}`),
    ``,
    ...(taxes ? [p.taxes, ...taxLines(taxes, ctx).map(([l, v]) => `  • ${l}: ${v}`), ``] : []),
    p.hours(formatHours(result.totalHours), riskBuffer),
    p.multiplier(result.valueMultiplier),
    ``,
    p.footer,
  ].join('\n')
}
