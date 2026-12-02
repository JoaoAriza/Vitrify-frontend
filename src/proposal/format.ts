import type { TierPrice } from '../api/proposals'

/** Valor para a minha tela (pt-BR), sem centavos quando é redondo. */
export function formatPrice(value: number, currency: string): string {
  const digits = Number.isInteger(value) ? 0 : 2
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .format(value)
    .replace(/[\u00a0\u202f]/g, ' ')
}

/** "R$ 497 a R$ 797", ou só um valor quando mínimo e máximo são iguais. */
export function formatRange(min: number, max: number, currency: string): string {
  return min === max ? formatPrice(min, currency) : `${formatPrice(min, currency)} a ${formatPrice(max, currency)}`
}

/** "R$ 497 a R$ 797 + R$ 69 a R$ 99/mês" */
export function formatTierPrice(price: TierPrice, currency: string): string {
  return `${formatRange(price.setupMin, price.setupMax, currency)} + ${formatRange(price.monthlyMin, price.monthlyMax, currency)}/mês`
}

/** Campo de valor: vazio ou zero = não cobra. */
export function parseAmount(text: string): number | null {
  const value = Number(text)
  return text.trim() === '' || !Number.isFinite(value) || value === 0 ? null : value
}

export function amountText(value: number | null | undefined): string {
  return value === null || value === undefined || value === 0 ? '' : String(value)
}
