import axios, { isAxiosError } from 'axios'

/**
 * Cliente HTTP único do app.
 *
 * Mesma origem: em dev o Vite faz proxy de /api, /preview e /actuator para o
 * backend, então o cookie de sessão (HttpOnly) vai sozinho e nada de token fica
 * no JavaScript. O axios lê o cookie XSRF-TOKEN e devolve no header X-XSRF-TOKEN
 * em requisições same-origin — o par que o Spring Security espera.
 */
export const api = axios.create({
  timeout: 15_000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
})

/** Endpoints em que 401 é resposta esperada, não "a sessão caiu". */
const AUTH_ENDPOINTS = ['/api/auth/me', '/api/auth/login']

let onUnauthorized: (() => void) | undefined

/** Chamado quando qualquer outra chamada toma 401 (sessão expirou): o app volta para o login. */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

api.interceptors.response.use(undefined, (error: unknown) => {
  if (
    isAxiosError(error) &&
    error.response?.status === 401 &&
    !AUTH_ENDPOINTS.includes(error.config?.url ?? '')
  ) {
    onUnauthorized?.()
  }
  return Promise.reject(error)
})
