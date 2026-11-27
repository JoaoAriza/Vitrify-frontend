import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChangePasswordForm } from './ChangePasswordForm'
import { changePassword } from '../api/auth'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/auth', () => ({ changePassword: vi.fn() }))

function renderForm() {
  return renderRoutes([{ path: '/', element: <ChangePasswordForm /> }], '/')
}

async function submit(current: string, next: string, confirm = next) {
  const user = userEvent.setup()
  if (current) await user.type(screen.getByLabelText('Senha atual'), current)
  if (next) await user.type(screen.getByLabelText('Nova senha'), next)
  if (confirm) await user.type(screen.getByLabelText('Confirmar nova senha'), confirm)
  await user.click(screen.getByRole('button', { name: 'Trocar senha' }))
}

describe('ChangePasswordForm', () => {
  beforeEach(() => {
    vi.mocked(changePassword).mockReset()
  })

  it('exige pelo menos 12 caracteres', async () => {
    renderForm()
    await submit('senha-do-seed', 'curta-11chr')

    expect(await screen.findByText('A senha precisa ter pelo menos 12 caracteres.')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('recusa mais de 72 bytes (acento conta 2)', async () => {
    renderForm()
    await submit('senha-do-seed', 'ã'.repeat(37))

    expect(await screen.findByText(/no máximo 72 bytes/)).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('exige que a confirmação confira', async () => {
    renderForm()
    await submit('senha-do-seed', 'uma-senha-nova-longa', 'outra-senha-diferente')

    expect(await screen.findByText('As senhas não conferem.')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('mostra embaixo do campo o erro que o backend devolveu', async () => {
    vi.mocked(changePassword).mockRejectedValue(
      httpError(400, { detail: 'Verifique os campos destacados.', errors: { currentPassword: 'Senha atual incorreta.' } }),
    )
    renderForm()
    await submit('nao-eh-a-atual', 'uma-senha-nova-longa')

    expect(await screen.findByText('Senha atual incorreta.')).toBeInTheDocument()
  })

  it('troca a senha, avisa e limpa o formulário', async () => {
    vi.mocked(changePassword).mockResolvedValue()
    renderForm()
    await submit('senha-do-seed', 'uma-senha-nova-longa')

    expect(await screen.findByRole('status')).toHaveTextContent('Senha alterada.')
    expect(changePassword).toHaveBeenCalledWith('senha-do-seed', 'uma-senha-nova-longa')
    expect(screen.getByLabelText('Nova senha')).toHaveValue('')
  })
})
