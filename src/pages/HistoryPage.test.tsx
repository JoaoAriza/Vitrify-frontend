import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoryPage } from './HistoryPage'
import { getClient, type Client } from '../api/clients'
import { addNote, fetchTimeline, markResponded, registerOutcome, type Timeline } from '../api/outcomes'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/clients', () => ({ getClient: vi.fn() }))
vi.mock('../api/outcomes', () => ({
  fetchTimeline: vi.fn(),
  registerOutcome: vi.fn(),
  markResponded: vi.fn(),
  addNote: vi.fn(),
}))

const CLIENT = {
  id: 'c1',
  businessName: 'Padaria da Vila',
  status: 'ENVIADO',
  source: 'MANUAL',
  locale: 'pt-BR',
  doNotContact: false,
} as Client

const TIMELINE: Timeline = {
  clientId: 'c1',
  status: 'ENVIADO',
  noResponseDays: 7,
  noResponseAt: '2026-12-09T13:00:00Z',
  events: [
    { at: '2026-12-02T13:00:00Z', type: 'CONTATO', title: 'Primeiro contato enviado (amostra)', detail: 'Olá!', undone: false, auto: false },
    { at: '2026-12-02T12:59:00Z', type: 'CONTATO', title: 'Primeiro contato enviado (amostra) — desfeito', detail: null, undone: true, auto: false },
    { at: '2026-11-28T10:00:00Z', type: 'CADASTRO', title: 'Cadastro manual', detail: null, undone: false, auto: false },
  ],
}

function renderPage() {
  return renderRoutes([{ path: '/clientes/:id/historico', element: <HistoryPage /> }], '/clientes/c1/historico')
}

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.mocked(getClient).mockReset().mockResolvedValue(CLIENT)
    vi.mocked(fetchTimeline).mockReset().mockResolvedValue(TIMELINE)
    vi.mocked(registerOutcome).mockReset()
    vi.mocked(markResponded).mockReset().mockResolvedValue()
    vi.mocked(addNote).mockReset().mockResolvedValue()
  })

  it('mostra a situação, o prazo do "sem resposta" e a timeline com o envio desfeito riscado', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Situação: Enviado' })).toBeInTheDocument()
    expect(await screen.findByText(/Vira “sem resposta” em 09\/12/)).toBeInTheDocument()
    const timeline = within(screen.getByRole('list'))
    expect(timeline.getAllByRole('listitem')).toHaveLength(3)
    expect(timeline.getByText('Primeiro contato enviado (amostra) — desfeito').closest('li')).toHaveClass(/undone/)
  })

  it('recusa: o backend pede o motivo e o "bloqueou" marca o não contatar sozinho', async () => {
    vi.mocked(registerOutcome)
      .mockRejectedValueOnce(
        httpError(400, { detail: 'Verifique os campos destacados.', errors: { refusalReason: 'Escolha o motivo da recusa.' } }),
      )
      .mockResolvedValueOnce({ id: 'o1', result: 'RECUSOU' } as Awaited<ReturnType<typeof registerOutcome>>)
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByLabelText('Recusou'))
    await user.click(screen.getByRole('button', { name: 'Registrar resultado' }))
    expect(await screen.findByText('Escolha o motivo da recusa.')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Motivo da recusa'), 'Bloqueou ou denunciou')
    expect(screen.getByLabelText(/Pôr na lista “não contatar”/)).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Registrar resultado' }))

    expect(registerOutcome).toHaveBeenLastCalledWith('c1', expect.objectContaining({
      result: 'RECUSOU',
      refusalReason: 'BLOQUEOU_OU_DENUNCIOU',
      addToDoNotContact: true,
      dealValue: null,
    }))
    expect(await screen.findByText('Resultado registrado: recusou.')).toBeInTheDocument()
  })

  it('fechou manda valor, moeda e modelo escolhido', async () => {
    vi.mocked(registerOutcome).mockResolvedValue({ id: 'o1', result: 'FECHADO' } as Awaited<ReturnType<typeof registerOutcome>>)
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByLabelText('Fechou'))
    await user.type(screen.getByLabelText('Valor fechado'), '1500')
    await user.type(screen.getByLabelText('Moeda'), 'eur')
    await user.selectOptions(screen.getByLabelText('Modelo escolhido pelo cliente'), 'classico')
    await user.click(screen.getByRole('button', { name: 'Registrar resultado' }))

    expect(registerOutcome).toHaveBeenCalledWith('c1', expect.objectContaining({
      result: 'FECHADO',
      dealValue: 1500,
      currency: 'EUR',
      chosenTemplate: 'classico',
      refusalReason: null,
    }))
  })

  it('"cliente respondeu" com a nota e nota avulsa', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(await screen.findByLabelText('Resposta ou nota'), 'Pediu o preço')
    await user.click(screen.getByRole('button', { name: 'Cliente respondeu' }))
    expect(markResponded).toHaveBeenCalledWith('c1', 'Pediu o preço')

    await user.type(screen.getByLabelText('Resposta ou nota'), 'Ligar sexta')
    await user.click(screen.getByRole('button', { name: 'Salvar nota' }))
    expect(addNote).toHaveBeenCalledWith('c1', 'Ligar sexta')
  })

  it('antes do primeiro contato não oferece resultado', async () => {
    vi.mocked(getClient).mockResolvedValue({ ...CLIENT, status: 'VITRINE_GERADA' })
    renderPage()

    expect(await screen.findByText('Resposta e resultado aparecem depois do primeiro contato.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar resultado' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cliente respondeu' })).not.toBeInTheDocument()
  })
})
