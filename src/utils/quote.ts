import { calculatePrice, computePackages, computeTaxes, NEGOTIATION_RANGE, type TaxBreakdown } from '../pricing'
import { LEVEL_LABEL, LEVER_LABEL } from '../data/levers'
import { PACKAGE_LABEL } from '../data/packages'
import { taxPreset } from '../data/taxPresets'
import { createMoney, USD_MONEY, type Money } from '../currency/money'
import { BASE_CURRENCY } from '../currency/currencies'
import { countryName } from '../ppp/countries'
import type { CalculatorState, PackageQuote, PriceFactor, PriceResult, PriceWarning } from '../types'
import { formatHours, formatSignedPercent } from './format'

/** Money de la cotización: su moneda y su tipo de cambio congelado. */
export function moneyFromState(state: CalculatorState): Money {
  return createMoney(state.exchangeRate)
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
export function taxesFromState(state: CalculatorState, result: PriceResult, money = moneyFromState(state)): TaxLines | null {
  if (!state.tax.enabled) return null
  const preset = taxPreset(state.tax.country)
  return {
    ...computeTaxes(money.toLocal(result.suggestedPrice), state.tax),
    vatLabel: preset.vatLabel,
    vatRate: state.tax.vatRate,
    withholdingLabel: preset.withholdingLabel,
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

function locationLabel(factor: number, country: string | null): string {
  return `Ajuste por país${country ? ` (${countryName(country)})` : ''} ×${factor}`
}

function valuePricingLabel(clientValue: number, valueShare: number, money: Money): string {
  return `Precio por valor (${valueShare}% de ${money.format(clientValue)}/año)`
}

/**
 * Líneas del desglose, compartidas por la UI, el PDF y el texto copiable.
 * Cada línea se convierte como diferencia de totales convertidos, así la
 * suma coincide con el precio sugerido en cualquier moneda.
 */
export function buildBreakdown(
  result: PriceResult,
  money: Money = USD_MONEY,
  country: string | null = null,
): BreakdownLine[] {
  const base = money.toLocal(result.basePrice)
  const levered = money.toLocal(result.basePrice + result.valueAdjustment)
  const effort = money.toLocal(result.effortPrice)
  const suggested = money.toLocal(result.suggestedPrice)
  const signed = (local: number) => `${local > 0 ? '+' : ''}${money.formatLocal(local)}`

  const lines: BreakdownLine[] = [
    {
      label: `${formatHours(result.totalHours)} × ${money.formatRate(result.baseHourlyRate)}`,
      amount: money.formatLocal(base),
      isAdjustment: false,
      amountValue: base,
    },
    {
      label: `Multiplicador de valor (×${result.valueMultiplier})`,
      amount: signed(levered - base),
      isAdjustment: true,
      amountValue: levered - base,
    },
  ]

  if (result.locationAdjustment !== 0) {
    lines.push({
      label: locationLabel(result.locationFactor, country),
      amount: signed(effort - levered),
      isAdjustment: true,
      amountValue: effort - levered,
    })
  }

  const valueFactor = result.factors.find((f) => f.kind === 'valuePricing')
  if (valueFactor) {
    lines.push({
      label: valuePricingLabel(valueFactor.clientValue, valueFactor.valueShare, money),
      amount: signed(suggested - effort),
      isAdjustment: true,
      amountValue: suggested - effort,
    })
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

function factorLabel(factor: PriceFactor, money: Money, country: string | null): string {
  switch (factor.kind) {
    case 'riskBuffer':
      return `Buffer de riesgo (+${factor.bufferPercent}% de horas)`
    case 'lever':
      return `${LEVER_LABEL[factor.lever]} · ${LEVEL_LABEL[factor.level]}`
    case 'location':
      return `${locationLabel(factor.factor, country)} · precios al ${Math.round(factor.priceLevel * 100)}% de EE. UU.`
    case 'valuePricing':
      return valuePricingLabel(factor.clientValue, factor.valueShare, money)
  }
}

/** Desglose explicativo: qué subió o bajó el precio y en cuánto. */
export function explainFactors(
  result: PriceResult,
  money: Money = USD_MONEY,
  country: string | null = null,
): FactorLine[] {
  return result.factors.map((factor) => ({
    label: factorLabel(factor, money, country),
    percent: formatSignedPercent(factor.percent),
    amount: money.formatSigned(factor.amount),
    direction: factor.amount > 0 ? 'up' : factor.amount < 0 ? 'down' : 'neutral',
  }))
}

/** Nota cuando se indicó valor para el cliente pero no superó al precio por esfuerzo. */
export function valuePricingNote(result: PriceResult, money: Money = USD_MONEY): string | null {
  if (result.valuePrice === null || result.pricingMethod !== 'effort') return null
  return `El precio por valor (${money.format(result.valuePrice)}) es menor que el precio por esfuerzo, así que se mantiene ${money.format(result.effortPrice)}.`
}

export function describeWarning(warning: PriceWarning, money: Money = USD_MONEY): string {
  switch (warning.kind) {
    case 'priceBelowFloor':
      return `El precio sugerido (${money.format(warning.price)}) está por debajo de tu piso de rentabilidad (${money.format(warning.floor)}): no cubre tus horas con buffer.`
    case 'rangeBelowFloor':
      return `El extremo bajo del rango (${money.format(warning.minPrice)}) queda por debajo de tu piso de rentabilidad. No negocies por debajo de ${money.format(warning.floor)}.`
  }
}

/** "09/12/2026" a partir de "2026-12-09". */
export function formatRateDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return y && m && d ? `${d}/${m}/${y}` : isoDate
}

/** "1 USD = 3.4658 PEN (tipo de cambio del 09/12/2026)", o null en USD. */
export function describeExchangeRate(money: Money): string | null {
  if (money.currency === BASE_CURRENCY) return null
  const rate = money.rate.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return `1 ${BASE_CURRENCY} = ${rate} ${money.currency}${money.date ? ` (tipo de cambio del ${formatRateDate(money.date)})` : ''}`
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
export function taxLines(taxes: TaxLines, money: Money): [string, string][] {
  const lines: [string, string][] = [
    ['Subtotal', money.formatLocal(taxes.subtotal)],
    [`${taxes.vatLabel} (${taxes.vatRate}%)`, money.formatLocal(taxes.vat)],
    ['Total', money.formatLocal(taxes.totalForClient)],
  ]
  if (taxes.withholding > 0) {
    lines.push(
      [`${taxes.withholdingLabel} (${taxes.withholdingRate}%)`, `-${money.formatLocal(taxes.withholding)}`],
      ['Neto a pagar', money.formatLocal(taxes.clientPays)],
    )
  }
  return lines
}

function packageLines(packages: PackageQuote[], money: Money): string[] {
  return packages.flatMap((pkg) => [
    `${PACKAGE_LABEL[pkg.tier]} — ${money.format(pkg.price)}`,
    ...pkg.deliverables.map((d) => `  • ${d}`),
    ``,
  ])
}

export interface ProposalOptions {
  money?: Money
  taxes?: TaxLines | null
  /** País del ajuste PPP, o null. */
  country?: string | null
}

export function buildProposalText(
  projectName: string,
  riskBuffer: number,
  result: PriceResult,
  packages: PackageQuote[],
  { money = USD_MONEY, taxes = null, country = null }: ProposalOptions = {},
): string {
  const fx = describeExchangeRate(money)
  return [
    `Cotización — ${projectName}`,
    ``,
    `Precio sugerido: ${money.format(result.suggestedPrice)}`,
    `Rango: ${money.format(result.minPrice)} — ${money.format(result.maxPrice)}`,
    ...(fx ? [fx] : []),
    ``,
    `Opciones:`,
    ``,
    ...packageLines(packages, money),
    `Desglose:`,
    ...buildBreakdown(result, money, country).map((line) => `  • ${line.label}: ${line.amount}`),
    ``,
    ...(taxes ? [`Impuestos (sobre el precio sugerido):`, ...taxLines(taxes, money).map(([l, v]) => `  • ${l}: ${v}`), ``] : []),
    `Horas totales: ${formatHours(result.totalHours)} (incluye +${riskBuffer}% buffer)`,
    `Multiplicador de valor: ×${result.valueMultiplier}`,
    ``,
    `Generado con ValuePricer · FeeCraft`,
  ].join('\n')
}
