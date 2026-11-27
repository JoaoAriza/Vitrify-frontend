import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireAuth } from './RequireAuth'
import { fetchMe } from '../api/auth'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/auth', () => ({ fetchMe: vi.fn() }))

const routes = [
  { path: '/login', element: <p>tela de login</p> },
  { element: <RequireAuth />, children: [{ path: '/configuracoes', element: <p>área interna</p> }] },
]

describe('RequireAuth', () => {
  beforeEach(() => {
    vi.mocked(fetchMe).mockReset()
  })

  it('sem sessão, manda para /login guardando o caminho em next', async () => {
    vi.mocked(fetchMe).mockResolvedValue(null)
    const { router } = renderRoutes(routes, '/configuracoes?aba=senha')

    expect(await screen.findByText('tela de login')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('?next=%2Fconfiguracoes%3Faba%3Dsenha')
  })

  it('com sessão, mostra a rota', async () => {
    vi.mocked(fetchMe).mockResolvedValue({ email: 'a@b.c', role: 'ADMIN', passwordChanged: true })
    renderRoutes(routes, '/configuracoes')

    expect(await screen.findByText('área interna')).toBeInTheDocument()
  })

  it('backend fora do ar: mostra erro com opção de tentar de novo', async () => {
    vi.mocked(fetchMe).mockRejectedValue(new Error('Network Error'))
    renderRoutes(routes, '/configuracoes')

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })
})
