import { isAxiosError } from 'axios'

/** Erro da API já normalizado (o backend responde ProblemDetail, RFC 9457). */
export interface Problem {
  /** 0 = sem resposta (backend fora do ar, rede). */
  status: number
  detail: string
  /** Erro por campo, quando o backend manda `errors: { campo: mensagem }`. */
  errors: Record<string, string>
  /** Segundos do header Retry-After (429). */
  retryAfter?: number
}

interface ProblemBody {
  detail?: string
  errors?: Record<string, string>
}

/** Quem responde estes sem corpo é o proxy do Vite: o backend caiu ou ainda está subindo. */
const BACKEND_DOWN = [502, 503, 504]

export function toProblem(error: unknown): Problem {
  if (isAxiosError<ProblemBody>(error) && error.response) {
    const { status, data, headers } = error.response
    const retryAfter = Number(headers?.['retry-after'])
    return {
      status,
      detail:
        data?.detail ??
        (BACKEND_DOWN.includes(status)
          ? `O servidor não respondeu (HTTP ${status}). O backend está rodando?`
          : `Erro inesperado (HTTP ${status}).`),
      errors: data?.errors ?? {},
      retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    }
  }
  return {
    status: 0,
    detail: 'Sem conexão com o servidor. O backend está rodando?',
    errors: {},
  }
}
