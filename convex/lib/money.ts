/**
 * Money helpers. Amounts are integers in the currency's minor unit
 * (e.g. cents). Shared by the backend, the agent tools and the UI.
 */

export const CURRENCIES: Array<{ code: string; name: string }> = [
  { code: 'USD', name: 'Dólar estadounidense' },
  { code: 'DOP', name: 'Peso dominicano' },
  { code: 'EUR', name: 'Euro' },
  { code: 'MXN', name: 'Peso mexicano' },
  { code: 'COP', name: 'Peso colombiano' },
  { code: 'ARS', name: 'Peso argentino' },
  { code: 'CLP', name: 'Peso chileno' },
  { code: 'PEN', name: 'Sol peruano' },
  { code: 'GTQ', name: 'Quetzal guatemalteco' },
  { code: 'CRC', name: 'Colón costarricense' },
  { code: 'UYU', name: 'Peso uruguayo' },
  { code: 'BRL', name: 'Real brasileño' },
  { code: 'GBP', name: 'Libra esterlina' },
  { code: 'CAD', name: 'Dólar canadiense' },
  { code: 'JPY', name: 'Yen japonés' },
]

export function currencyDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    )
  } catch {
    return 2
  }
}

export function toMajor(minor: number, currency: string): number {
  return minor / 10 ** currencyDigits(currency)
}

/** Converts a major-unit number (e.g. 12.34) to integer minor units. */
export function toMinor(major: number, currency: string): number {
  return Math.round(major * 10 ** currencyDigits(currency))
}

/**
 * Parses user input such as "1,234.56", "1.234,56" or "1234" into minor
 * units. Returns null when the text is not a valid non-negative amount.
 */
export function parseAmount(input: string, currency: string): number | null {
  let s = input.trim().replace(/[^\d.,-]/g, '')
  if (!s || s.startsWith('-')) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  const decimalSep = lastDot > lastComma ? '.' : lastComma > lastDot ? ',' : null
  if (decimalSep) {
    const other = decimalSep === '.' ? ',' : '.'
    const decimals = s.length - s.lastIndexOf(decimalSep) - 1
    // "1,234" with 3 digits after the only separator is a thousands separator.
    if (s.split(decimalSep).length === 2 && decimals === 3 && !s.includes(other)) {
      s = s.replace(decimalSep, '')
    } else {
      s = s.split(other).join('').replace(decimalSep, '.')
    }
  }
  const n = Number(s)
  if (!Number.isFinite(n) || n < 0) return null
  return toMinor(n, currency)
}

export function formatMoney(
  minor: number,
  currency: string,
  opts: { locale?: string; signDisplay?: 'auto' | 'always' | 'exceptZero'; compact?: boolean; whole?: boolean } = {},
): string {
  const major = toMajor(minor, currency)
  try {
    return new Intl.NumberFormat(opts.locale ?? 'es', {
      style: 'currency',
      currency,
      signDisplay: opts.signDisplay ?? 'auto',
      notation: opts.compact ? 'compact' : 'standard',
      maximumFractionDigits: opts.compact ? 1 : opts.whole ? 0 : undefined,
      minimumFractionDigits: opts.whole && !opts.compact ? 0 : undefined,
    }).format(major)
  } catch {
    return `${major.toFixed(2)} ${currency}`
  }
}

/** Plain major-unit string for form inputs, e.g. 123456 -> "1234.56". */
export function minorToInput(minor: number, currency: string): string {
  const digits = currencyDigits(currency)
  return (minor / 10 ** digits).toFixed(digits)
}
