import { AxiosError } from 'axios'
import { describe, expect, it } from 'vitest'
import { toProblem } from './problem'
import { httpError } from '../test/http'

describe('toProblem', () => {
  it.each([502, 503, 504])('%i sem corpo (backend caiu): diz o que conferir', (status) => {
    expect(toProblem(httpError(status, '')).detail).toBe(
      `O servidor não respondeu (HTTP ${status}). O backend está rodando?`,
    )
  })

  it('503 com o motivo do backend: mostra o motivo', () => {
    expect(toProblem(httpError(503, { detail: 'Instale o FFmpeg completo.' })).detail).toBe('Instale o FFmpeg completo.')
  })

  it('outro erro sem corpo continua inesperado, e sem resposta nenhuma é falta de conexão', () => {
    expect(toProblem(httpError(500, '')).detail).toBe('Erro inesperado (HTTP 500).')
    expect(toProblem(new AxiosError('Network Error'))).toMatchObject({
      status: 0,
      detail: 'Sem conexão com o servidor. O backend está rodando?',
    })
  })
})
