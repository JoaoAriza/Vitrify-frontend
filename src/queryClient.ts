import { QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

/** Repete uma vez só falha de rede/5xx; 4xx (401, 404, 409…) é resposta, não instabilidade. */
function shouldRetry(failureCount: number, error: unknown) {
  if (isAxiosError(error) && error.response && error.response.status < 500) return false
  return failureCount < 1
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, refetchOnWindowFocus: false },
  },
})
