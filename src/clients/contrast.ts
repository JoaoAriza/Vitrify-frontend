/**
 * Contraste WCAG 2.x — a mesma conta do backend (Contrast.java), para avisar enquanto a cor
 * é escolhida. Quem decide de verdade é o backend (themeContrast na resposta).
 */
export const AA_NORMAL_TEXT = 4.5
export const LIGHT_TEXT = '#ffffff'
export const DARK_TEXT = '#111111'

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

function channel(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const rgb = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((rgb >> 16) & 0xff) + 0.7152 * channel((rgb >> 8) & 0xff) + 0.0722 * channel(rgb & 0xff)
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Arredonda para baixo: 4.47 vira 4.4, nunca "4.5" passando no limite. */
function floor1(value: number): number {
  return Math.floor(value * 10) / 10
}

export interface TextOn {
  color: string
  ratio: number
}

export function bestTextOn(background: string): TextOn {
  const withLight = contrastRatio(LIGHT_TEXT, background)
  const withDark = contrastRatio(DARK_TEXT, background)
  return withLight >= withDark
    ? { color: LIGHT_TEXT, ratio: floor1(withLight) }
    : { color: DARK_TEXT, ratio: floor1(withDark) }
}

export interface ThemeColors {
  primary: string
  secondary?: string | null
  accent?: string | null
}

/** Uma frase por cor que nem com o melhor texto chega a 4.5:1. */
export function contrastWarnings(colors: ThemeColors): string[] {
  const named: Array<[string, string | null | undefined]> = [
    ['primária', colors.primary],
    ['secundária', colors.secondary],
    ['de destaque', colors.accent],
  ]
  const warnings: string[] = []
  for (const [name, hex] of named) {
    if (!hex || !HEX_COLOR.test(hex)) continue
    const best = bestTextOn(hex)
    if (best.ratio < AA_NORMAL_TEXT) {
      warnings.push(
        `Texto sobre a cor ${name} (${hex.toLowerCase()}) fica com contraste ${best.ratio.toFixed(1)}:1 — abaixo de 4.5:1 (WCAG AA).`,
      )
    }
  }
  return warnings
}
