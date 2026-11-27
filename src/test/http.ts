import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

/** AxiosError com resposta, como o backend devolveria (ProblemDetail). */
export function httpError(status: number, data: unknown = {}, headers: Record<string, string> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  const response: AxiosResponse = { status, statusText: '', data, headers, config }
  return new AxiosError(`HTTP ${status}`, 'ERR_BAD_REQUEST', config, undefined, response)
}
