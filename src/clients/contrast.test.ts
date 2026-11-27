import { describe, expect, it } from 'vitest'
import { bestTextOn, contrastRatio, contrastWarnings, DARK_TEXT, LIGHT_TEXT } from './contrast'
import { palettesFor } from './constants'

describe('contrast (mesma conta do Contrast.java)', () => {
  it('branco × preto = 21:1', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2)
  })

  it('texto branco sobre cor escura, escuro sobre cor clara', () => {
    expect(bestTextOn('#0f766e').color).toBe(LIGHT_TEXT)
    expect(bestTextOn('#ffeb3b').color).toBe(DARK_TEXT)
  })

  it('cinza médio não passa com nenhum texto e gera aviso', () => {
    expect(bestTextOn('#797979').ratio).toBeLessThan(4.5)
    const warnings = contrastWarnings({ primary: '#0f766e', accent: '#797979' })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('de destaque')
  })

  it('ignora cor vazia ou incompleta (ainda sendo digitada)', () => {
    expect(contrastWarnings({ primary: '#0f766e', secondary: '', accent: '#12' })).toEqual([])
  })

  it('toda paleta sugerida tem primária e secundária legíveis', () => {
    const categories = ['Padaria', 'Barbearia', 'Salão de beleza', 'Academia', 'Qualquer outra']
    for (const category of categories) {
      for (const palette of palettesFor(category)) {
        expect(bestTextOn(palette.primary).ratio, `${palette.name} primária`).toBeGreaterThanOrEqual(4.5)
        expect(bestTextOn(palette.secondary).ratio, `${palette.name} secundária`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
