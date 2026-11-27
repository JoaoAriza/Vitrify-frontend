import { isAxiosError } from 'axios'
import { api } from './client'

export interface Me {
  email: string
  role: 'ADMIN'
  /** false enquanto for a senha do seed (.env) — o app mostra o aviso para trocar. */
  passwordChanged: boolean
}

/** Usuário logado, ou null se não houver sessão. */
export async function fetchMe(): Promise<Me | null> {
  try {
    const { data } = await api.get<Me>('/api/auth/me')
    return data
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) return null
    throw error
  }
}

/**
 * O backend entrega o cookie XSRF-TOKEN em qualquer resposta. Se a página foi aberta
 * direto no /login e o usuário enviou antes do primeiro GET voltar, pede um agora —
 * senão o POST tomaria 403 de CSRF.
 */
async function ensureCsrfCookie() {
  const hasToken = document.cookie.split('; ').some((c) => c.startsWith('XSRF-TOKEN='))
  if (!hasToken) await fetchMe().catch(() => undefined)
}

export async function login(email: string, password: string): Promise<Me> {
  await ensureCsrfCookie()
  const { data } = await api.post<Me>('/api/auth/login', { email, password })
  return data
}

export async function logout(): Promise<void> {
  await ensureCsrfCookie()
  await api.post('/api/auth/logout')
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await ensureCsrfCookie()
  await api.put('/api/auth/password', { currentPassword, newPassword })
}
