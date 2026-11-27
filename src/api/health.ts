import { api } from './client'

export type HealthStatus = 'UP' | 'DOWN' | 'OUT_OF_SERVICE' | 'UNKNOWN'

/**
 * Health do backend (inclui o banco). O actuator responde 503 quando algo está
 * DOWN — isso é uma resposta válida aqui, não um erro de rede.
 */
export async function fetchHealth(): Promise<HealthStatus> {
  const { data } = await api.get<{ status: HealthStatus }>('/actuator/health', {
    validateStatus: (status) => status === 200 || status === 503,
  })
  return data.status
}
