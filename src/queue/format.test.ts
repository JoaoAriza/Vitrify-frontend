import { describe, expect, it } from 'vitest'
import type { QueueToday } from '../api/queue'
import { countdown, formatOwnerTime, queueStatusText } from './format'

const NOW = new Date('2026-12-02T13:00:00Z').getTime() // qua 10:00 em São Paulo

function today(overrides: Partial<QueueToday>): QueueToday {
  return {
    date: '2026-12-02',
    status: 'EM_ANDAMENTO',
    generatedAt: null,
    startedAt: null,
    generatesAt: '07:00:00',
    ownerTimeZone: 'America/Sao_Paulo',
    sentToday: 7,
    dailyCap: 20,
    configuredCap: 20,
    brakeActive: false,
    brakeReason: null,
    nextAllowedAt: null,
    hourlyCap: 5,
    hourlyLimited: false,
    nextReleaseAt: null,
    items: [],
    review: [],
    ...overrides,
  }
}

describe('contador da fila', () => {
  it('próximo em m:ss', () => {
    expect(queueStatusText(today({ nextReleaseAt: '2026-12-02T13:02:13Z' }), NOW)).toBe('próximo em 2:13')
  })

  it('mais de 1 h: mostra o horário no meu fuso', () => {
    expect(queueStatusText(today({ nextReleaseAt: '2026-12-02T17:00:00Z' }), NOW)).toBe('próximo às 14:00')
  })

  it('diz quando quem segura é o limite por hora', () => {
    const at = '2026-12-02T13:41:20Z'
    expect(queueStatusText(today({ nextAllowedAt: at, nextReleaseAt: at, hourlyLimited: true }), NOW)).toBe(
      'limite de 5 por hora, próximo em 41:20',
    )
    // A janela do cliente abre depois da hora: a espera é dela.
    expect(
      queueStatusText(today({ nextAllowedAt: at, nextReleaseAt: '2026-12-02T17:00:00Z', hourlyLimited: true }), NOW),
    ).toBe('próximo às 14:00')
  })

  it('antes da geração, pausada e limite atingido', () => {
    expect(queueStatusText(today({ status: null }), NOW)).toBe('fila às 07:00')
    expect(queueStatusText(today({ status: 'PAUSADA' }), NOW)).toBe('envios pausados')
    expect(queueStatusText(today({ sentToday: 20 }), NOW)).toBe('limite do dia atingido')
  })

  it('countdown com horas e sem negativo', () => {
    expect(countdown('2026-12-02T14:01:05Z', NOW)).toBe('1:01:05')
    expect(countdown('2026-12-02T12:00:00Z', NOW)).toBe('0:00')
  })

  it('horário de outro dia ganha o dia da semana', () => {
    const now = new Date(NOW)
    expect(formatOwnerTime('2026-12-02T17:00:00Z', 'America/Sao_Paulo', now)).toBe('14:00')
    expect(formatOwnerTime('2026-12-07T12:00:00Z', 'America/Sao_Paulo', now)).toMatch(/^seg\.? 09:00$/)
  })
})
