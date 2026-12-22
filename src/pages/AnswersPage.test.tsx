import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AnswersPage } from './AnswersPage'
import { fetchAnswers, undoAnswer, type Answers, type RegisteredAnswer, type WaitingClient } from '../api/answers'
import { markResponded, registerOutcome, type Outcome } from '../api/outcomes'
import { fetchQueueToday, type QueueToday } from '../api/queue'
import { fetchCountries, type Country } from '../api/reference'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/answers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/answers')>()),
  fetchAnswers: vi.fn(),
  undoAnswer: vi.fn(),
}))
vi.mock('../api/outcomes', () => ({ registerOutcome: vi.fn(), markResponded: vi.fn() }))
vi.mock('../api/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queue')>()),
  fetchQueueToday: vi.fn(),
}))
vi.mock('../api/reference', () => ({ fetchCountries: vi.fn() }))

const RITA: WaitingClient = {
  clientId: 'c1',
  businessName: 'Sartoria Rita',
  category: 'Costureira',
  city: 'Torino',
  countryCode: 'IT',
  phoneInternational: '+39 347 000 0001',
  status: 'ENVIADO',
  sentAt: '2026-12-18T15:00:00Z',
}
const PORTO: WaitingClient = {
  ...RITA,
  clientId: 'c2',
  businessName: 'Clínica São João',
  category: 'Dentista',
  city: 'Porto',
  countryCode: 'PT',
  phoneInternational: '+351 912 000 002',
  sentAt: '2026-12-17T15:00:00Z',
}
const QUIET: WaitingClient = {
  ...RITA,
  clientId: 'c3',
  businessName: 'Pizzeria Quieta',
  city: 'Milano',
  phoneInternational: '+39 347 000 0003',
  status: 'SEM_RESPOSTA',
  sentAt: '2026-12-08T15:00:00Z',
}
const LIST: Answers = { waiting: [RITA, PORTO, QUIET], recent: [] }

const RECENT: RegisteredAnswer = {
  id: 'o9',
  clientId: 'c9',
  businessName: 'Bob Plumbing',
  answer: 'RECUSOU',
  refusalReason: 'FAZ_COM_IA',
  answeredAt: '2026-12-17T15:00:00Z',
  registeredAt: '2026-12-22T15:00:00Z',
  undoable: true,
}

function renderPage() {
  return renderRoutes([{ path: '/respostas', element: <AnswersPage /> }], '/respostas')
}

const row = async (name: string) => (await screen.findByRole('link', { name })).closest('li')!
const names = () =>
  within(screen.getByRole('list', { name: 'Esperando resposta' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('AnswersPage', () => {
  beforeEach(() => {
    vi.mocked(fetchAnswers).mockReset().mockResolvedValue(LIST)
    vi.mocked(undoAnswer).mockReset().mockResolvedValue()
    vi.mocked(registerOutcome).mockReset().mockResolvedValue({ id: 'o1' } as Outcome)
    vi.mocked(markResponded).mockReset().mockResolvedValue({ id: 'e1' })
    vi.mocked(fetchQueueToday).mockReset().mockResolvedValue({ brakeActive: false, items: [] } as unknown as QueueToday)
    vi.mocked(fetchCountries)
      .mockReset()
      .mockResolvedValue([{ code: 'IT', name: 'Itália' }, { code: 'PT', name: 'Portugal' }] as Country[])
  })

  it('um clique registra o motivo, e a linha fica no lugar com "Desfazer"', async () => {
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')
    // Depois do registro o backend não manda mais este cliente.
    vi.mocked(fetchAnswers).mockResolvedValue({ waiting: [PORTO, QUIET], recent: [] })

    await user.click(within(rita).getByRole('button', { name: 'Faz com IA' }))

    expect(await within(rita).findByRole('status')).toHaveTextContent('Registrado: Faz com IA')
    expect(registerOutcome).toHaveBeenCalledTimes(1)
    expect(registerOutcome).toHaveBeenCalledWith('c1', expect.objectContaining({
      result: 'RECUSOU',
      refusalReason: 'FAZ_COM_IA',
      decidedOn: null,
      addToDoNotContact: false,
    }))
    await waitFor(() => expect(fetchAnswers).toHaveBeenCalledTimes(2))
    expect(names()).toEqual(['Sartoria Rita', 'Clínica São João'])
    // Um segundo clique no mesmo lugar não registra de novo, nem no cliente de baixo.
    for (const button of rita.querySelectorAll('[role="group"] button')) expect(button).toBeDisabled()
  })

  it('desfazer devolve os botões', async () => {
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')

    await user.click(within(rita).getByRole('button', { name: 'Recebe muitas ofertas' }))
    await user.click(await within(rita).findByRole('button', { name: 'Desfazer' }))

    expect(undoAnswer).toHaveBeenCalledWith('o1')
    await waitFor(() => expect(within(rita).queryByRole('status')).not.toBeInTheDocument())
    expect(within(rita).getByRole('button', { name: 'Recebe muitas ofertas' })).toBeEnabled()
  })

  it('a data escolhida vale para os cliques, no "respondeu" e no resultado, e fica à vista', async () => {
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')
    fireEvent.change(screen.getByLabelText('Data da resposta'), { target: { value: '2026-12-19' } })
    expect(screen.getByText('Vale para todos os cliques.')).toBeInTheDocument()

    await user.click(within(rita).getByRole('button', { name: 'Respondeu' }))
    expect(markResponded).toHaveBeenCalledWith('c1', null, '2026-12-19')
    expect(await within(rita).findByRole('status')).toHaveTextContent('Registrado: Respondeu, em 19/12')

    const porto = await row('Clínica São João')
    await user.click(within(porto).getByRole('button', { name: 'Sem interesse' }))
    expect(registerOutcome).toHaveBeenCalledWith('c2', expect.objectContaining({ decidedOn: '2026-12-19' }))

    await user.click(screen.getByRole('button', { name: 'Voltar para hoje' }))
    expect(screen.getByText('Vazio = hoje.')).toBeInTheDocument()
  })

  it('quem só respondeu pode ganhar outro registro na mesma visita', async () => {
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')

    await user.click(within(rita).getByRole('button', { name: 'Respondeu' }))
    await user.click(await within(rita).findByRole('button', { name: 'Registrar outra' }))
    await user.click(within(rita).getByRole('button', { name: 'Sem interesse' }))

    expect(await within(rita).findByRole('status')).toHaveTextContent('Registrado: Sem interesse')
    expect(within(rita).queryByRole('button', { name: 'Registrar outra' })).not.toBeInTheDocument()
  })

  it('"Outra resposta": bloqueou vai para o "não contatar"; WhatsApp não disponível não é recusa', async () => {
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')
    const porto = await row('Clínica São João')

    await user.selectOptions(within(rita).getByLabelText('Outra resposta'), 'BLOQUEOU_OU_DENUNCIOU')
    await user.selectOptions(within(porto).getByLabelText('Outra resposta'), 'SEM_WHATSAPP')

    expect(registerOutcome).toHaveBeenCalledWith('c1', expect.objectContaining({
      result: 'RECUSOU',
      refusalReason: 'BLOQUEOU_OU_DENUNCIOU',
      addToDoNotContact: true,
    }))
    expect(registerOutcome).toHaveBeenCalledWith('c2', expect.objectContaining({
      result: 'SEM_WHATSAPP',
      refusalReason: null,
      addToDoNotContact: false,
    }))
  })

  it('esconde os "sem resposta", mas a busca acha todos: nome sem acento, país e telefone', async () => {
    const user = userEvent.setup()
    renderPage()
    await row('Sartoria Rita')
    expect(names()).toEqual(['Sartoria Rita', 'Clínica São João'])

    const search = screen.getByLabelText('Buscar quem respondeu')
    await user.type(search, 'italia')
    expect(names()).toEqual(['Sartoria Rita', 'Pizzeria Quieta'])
    await user.clear(search)
    await user.type(search, 'sao joao')
    expect(names()).toEqual(['Clínica São João'])
    await user.clear(search)
    await user.type(search, '0000003')
    expect(names()).toEqual(['Pizzeria Quieta'])
    await user.clear(search)
    await user.type(search, 'zzz')
    expect(screen.getByText('Ninguém encontrado com essa busca.')).toBeInTheDocument()

    await user.clear(search)
    await user.click(screen.getByLabelText('Mostrar os “sem resposta” (1)'))
    expect(names()).toHaveLength(3)
  })

  it('recusado pelo backend: o motivo aparece na linha e os botões continuam', async () => {
    vi.mocked(registerOutcome).mockRejectedValue(
      httpError(400, {
        detail: 'Verifique os campos destacados.',
        errors: { decidedOn: 'O primeiro contato foi em 18/12: a resposta não pode ser antes.' },
      }),
    )
    const user = userEvent.setup()
    renderPage()
    const rita = await row('Sartoria Rita')

    await user.click(within(rita).getByRole('button', { name: 'Sem interesse' }))

    expect(await within(rita).findByRole('alert')).toHaveTextContent('O primeiro contato foi em 18/12')
    expect(within(rita).getByRole('button', { name: 'Sem interesse' })).toBeEnabled()
  })

  it('as registradas nas últimas 24 h ficam do lado, com "Desfazer" só no que ainda dá', async () => {
    vi.mocked(fetchAnswers).mockResolvedValue({
      waiting: [RITA],
      recent: [RECENT, { ...RECENT, id: 'o8', clientId: 'c8', businessName: 'Oficina Velha', undoable: false }],
    })
    vi.mocked(undoAnswer).mockRejectedValueOnce(httpError(409, { detail: 'O cliente já tem algo mais novo.' }))
    const user = userEvent.setup()
    renderPage()

    const recent = within(await screen.findByRole('list', { name: 'Registradas nas últimas 24 h' }))
    expect(recent.getAllByText('Faz com IA · resposta de 17/12')).toHaveLength(2)
    expect(recent.queryByRole('button', { name: 'Desfazer: Oficina Velha' })).not.toBeInTheDocument()
    await user.click(recent.getByRole('button', { name: 'Desfazer: Bob Plumbing' }))

    expect(undoAnswer).toHaveBeenCalledWith('o9')
    expect(await recent.findByRole('alert')).toHaveTextContent('algo mais novo')
  })

  it('com o freio ligado, o aviso aparece na tela', async () => {
    vi.mocked(fetchQueueToday).mockResolvedValue({
      brakeActive: true,
      brakeReason: 'Freio de qualidade: 3 de 6 respostas em 7 dias.',
      items: [],
    } as unknown as QueueToday)
    renderPage()

    expect(await screen.findByText(/Freio de qualidade: 3 de 6/)).toBeInTheDocument()
  })
})
