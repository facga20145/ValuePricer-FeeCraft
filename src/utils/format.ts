const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatCurrency(amount: number): string {
  return usd.format(amount)
}

/** Igual que formatCurrency pero con "+" delante de los montos positivos. */
export function formatSignedCurrency(amount: number): string {
  return `${amount > 0 ? '+' : ''}${usd.format(amount)}`
}

/** Porcentaje entero con signo: "+18%", "-4%", "0%". */
export function formatSignedPercent(percent: number): string {
  const rounded = Math.round(percent)
  if (rounded === 0) return '0%'
  return `${rounded > 0 ? '+' : ''}${rounded}%`
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(1)}h`
}

export function formatRate(rate: number): string {
  return `$${rate}/h`
}
