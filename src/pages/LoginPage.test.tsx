import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'
import { fetchMe, login, type Me } from '../api/auth'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/auth', () => ({ fetchMe: vi.fn(), login: vi.fn() }))

const ME: Me = { email: 'admin@vitrify.test', role: 'ADMIN', passwordChanged: false }

function renderLogin(path = '/login') {
  return renderRoutes(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <p>painel</p> },
      { path: '/configuracoes', element: <p>configurações</p> },
    ],
    path,
  )
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('E-mail'), email)
  await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(fetchMe).mockReset().mockResolvedValue(null)
    vi.mocked(login).mockReset()
  })

  it('valida o e-mail antes de chamar a API', async () => {
    renderLogin()
    await fillAndSubmit('nao-eh-email', 'qualquer')

    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('entra e volta para a página de origem (next)', async () => {
    vi.mocked(login).mockResolvedValue(ME)
    renderLogin('/login?next=%2Fconfiguracoes')

    await fillAndSubmit('admin@vitrify.test', 'senha-do-seed')

    expect(await screen.findByText('configurações')).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith('admin@vitrify.test', 'senha-do-seed')
  })

  it('ignora next externo (open redirect) e vai para o painel', async () => {
    vi.mocked(login).mockResolvedValue(ME)
    renderLogin('/login?next=%2F%2Fevil.example')

    await fillAndSubmit('admin@vitrify.test', 'senha-do-seed')

    expect(await screen.findByText('painel')).toBeInTheDocument()
  })

  it('mostra mensagem genérica em 401 e limpa a senha', async () => {
    vi.mocked(login).mockRejectedValue(httpError(401, { detail: 'Credenciais inválidas.' }))
    renderLogin()

    await fillAndSubmit('admin@vitrify.test', 'errada')

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos.')
    await waitFor(() => expect(screen.getByLabelText('Senha')).toHaveValue(''))
  })

  it('mostra o tempo de espera do rate limit (429)', async () => {
    vi.mocked(login).mockRejectedValue(
      httpError(429, { detail: 'Muitas tentativas de login. Tente novamente em 42 s.' }, { 'retry-after': '42' }),
    )
    renderLogin()

    await fillAndSubmit('admin@vitrify.test', 'errada')

    expect(await screen.findByRole('alert')).toHaveTextContent('Tente novamente em 42 s.')
  })

  it('quem já está logado é levado direto para o painel', async () => {
    vi.mocked(fetchMe).mockResolvedValue(ME)
    renderLogin()

    expect(await screen.findByText('painel')).toBeInTheDocument()
  })
})
