// Los montos de dinero se formatean con Money (src/currency/money.ts).

/** Porcentaje entero con signo: "+18%", "-4%", "0%". */
export function formatSignedPercent(percent: number): string {
  const rounded = Math.round(percent)
  if (rounded === 0) return '0%'
  return `${rounded > 0 ? '+' : ''}${rounded}%`
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(1)}h`
}
