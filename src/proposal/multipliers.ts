import type { TierPrice } from '../api/proposals'

/** Da planilha de preços: quanto cada nível custa em relação ao nível 1 (criação e mensalidade). */
const MULTIPLIERS: { tier: number; setup: number; monthly: number }[] = [
  { tier: 2, setup: 2, monthly: 1.6 },
  { tier: 3, setup: 3.2, monthly: 2.2 },
  { tier: 4, setup: 5, monthly: 3 },
  { tier: 5, setup: 8, monthly: 4.5 },
]

/** Os níveis 2 a 5 a partir do 1, em valores inteiros, como na planilha. */
export function derivedFromFirst(first: Omit<TierPrice, 'tier'>): TierPrice[] {
  return MULTIPLIERS.map((m) => ({
    tier: m.tier,
    setupMin: Math.round(first.setupMin * m.setup),
    setupMax: Math.round(first.setupMax * m.setup),
    monthlyMin: Math.round(first.monthlyMin * m.monthly),
    monthlyMax: Math.round(first.monthlyMax * m.monthly),
  }))
}
