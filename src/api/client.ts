import axios from 'axios'

/**
 * Cliente HTTP único do app.
 *
 * Mesma origem: em dev o Vite faz proxy de /api, /preview e /actuator para o
 * backend, então o cookie de sessão (HttpOnly) vai sozinho e nada de token fica
 * no JavaScript. O axios lê o cookie XSRF-TOKEN e devolve no header X-XSRF-TOKEN
 * em requisições same-origin — o par que o Spring Security espera (fase 1).
 */
export const api = axios.create({
  timeout: 15_000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
})
