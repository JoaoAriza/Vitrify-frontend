import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientForm } from './ClientForm'
import { emptyClientForm } from './formModel'
import { inspectPhone, type Country } from '../../api/reference'
import type { ClientPayload } from '../../api/clients'
import { httpError } from '../../test/http'
import { renderRoutes } from '../../test/renderRoutes'

vi.mock('../../api/reference', () => ({ inspectPhone: vi.fn() }))

const COUNTRIES: Country[] = [
  {
    code: 'BR',
    name: 'Brasil',
    mapped: true,
    defaultLocale: 'pt-BR',
    altLocales: [],
    currency: 'BRL',
    defaultTimeZone: 'America/Sao_Paulo',
    singleTimeZone: false,
  },
  {
    code: 'JP',
    name: 'Japão',
    mapped: false,
    defaultLocale: 'en',
    altLocales: [],
    currency: null,
    defaultTimeZone: null,
    singleTimeZone: false,
  },
]

function renderForm(onSubmit: (payload: ClientPayload) => Promise<unknown>) {
  return renderRoutes(
    [
      {
        path: '/',
        element: (
          <ClientForm
            defaultValues={emptyClientForm()}
            countries={COUNTRIES}
            onSubmit={onSubmit}
            submitLabel="Cadastrar cliente"
            photo={<p>foto</p>}
          />
        ),
      },
    ],
    '/',
  )
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome do estabelecimento *'), 'Padaria da Vila')
  await user.type(screen.getByLabelText('Categoria *'), 'Padaria')
  await user.type(screen.getByLabelText('Cidade *'), 'Maringá')
  await user.type(screen.getByLabelText('Telefone *'), '(44) 99999-8888')
}

describe('ClientForm', () => {
  beforeEach(() => {
    vi.mocked(inspectPhone).mockReset().mockResolvedValue({
      valid: true,
      e164: '+5544999998888',
      international: '+55 44 99999-8888',
      type: 'MOBILE',
      whatsappLikely: true,
      region: 'BR',
      timeZone: 'America/Sao_Paulo',
    })
  })

  it('não envia sem os obrigatórios e mostra o erro no campo', async () => {
    const onSubmit = vi.fn()
    renderForm(onSubmit)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    expect(await screen.findByText('Informe o nome do estabelecimento.')).toBeInTheDocument()
    expect(screen.getByText('Informe o telefone.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('envia o payload com os campos automáticos em null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const payload = onSubmit.mock.calls[0][0] as ClientPayload
    expect(payload).toMatchObject({
      businessName: 'Padaria da Vila',
      countryCode: 'BR',
      phone: '(44) 99999-8888',
      whatsappEnabled: null,
      locale: null,
      timeZone: null,
      openingHours: null,
    })
    expect(payload.theme.primary).toBe('#0f766e')
  })

  it('mostra no campo o erro que o backend devolveu', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      httpError(400, {
        detail: 'Verifique os campos destacados.',
        errors: { phone: 'Telefone inválido para o país escolhido.', whatsappEnabled: 'campo desconhecido' },
      }),
    )
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    expect(await screen.findByText('Telefone inválido para o país escolhido.')).toBeInTheDocument()
    // Erro sem campo correspondente vai para o alerta geral junto com o detail.
    expect(screen.getByText(/Verifique os campos destacados\. campo desconhecido/)).toBeInTheDocument()
  })

  it('telefone fixo: mostra o tipo e o aviso de que fica fora da fila', async () => {
    vi.mocked(inspectPhone).mockResolvedValue({
      valid: true,
      e164: '+554432221234',
      international: '+55 44 3222-1234',
      type: 'FIXED_LINE',
      whatsappLikely: false,
      region: 'BR',
      timeZone: 'America/Sao_Paulo',
    })
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Telefone *'), '44 3222-1234')

    expect(await screen.findByText('Fixo')).toBeInTheDocument()
    expect(screen.getByText(/Provável fixo, sem WhatsApp/)).toBeInTheDocument()
    expect(inspectPhone).toHaveBeenCalledWith('44 3222-1234', 'BR')
  })

  it('avisa quando a cor de destaque não tem contraste', async () => {
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Cor de destaque'), '#797979')

    expect(await screen.findByText(/Texto sobre a cor de destaque \(#797979\)/)).toBeInTheDocument()
  })

  it('paleta sugerida preenche as três cores', async () => {
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Categoria *'), 'Barbearia')
    await user.click(screen.getByRole('button', { name: /Navalha/ }))

    expect(screen.getByLabelText('Cor primária *')).toHaveValue('#1f2937')
    expect(screen.getByLabelText('Cor de destaque')).toHaveValue('#d4a017')
  })
})
