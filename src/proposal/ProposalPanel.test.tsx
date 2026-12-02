import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProposalPanel } from './ProposalPanel'
import { fetchProposalOptions, previewProposal, sendProposal, type ProposalOptions } from '../api/proposals'
import type { SentContact } from '../api/contacts'
import { openBlankTab } from '../contact/whatsapp'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/proposals', () => ({
  fetchProposalOptions: vi.fn(),
  previewProposal: vi.fn(),
  sendProposal: vi.fn(),
}))
vi.mock('../contact/whatsapp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../contact/whatsapp')>()),
  openBlankTab: vi.fn(),
}))

function tier(number: number, name: string, price: [number, number, number, number] | null) {
  return {
    number,
    name,
    items: ['Item'],
    trigger: `Quando ${number}`,
    infraCost: 'R$ 0 a R$ 10/mês',
    price: price && { tier: number, setupMin: price[0], setupMax: price[1], monthlyMin: price[2], monthlyMax: price[3] },
  }
}

const OPTIONS: ProposalOptions = {
  locale: 'pt-BR',
  countryName: 'Brasil',
  currency: 'BRL',
  hasPriceTable: true,
  suggestedTier: 3,
  suggestionReason: 'negócio que trabalha com hora marcada',
  tiers: [tier(1, 'Site Vitrine', [497, 797, 69, 99]), tier(3, 'Site com Agenda e Painel', [1590, 2550, 152, 218])],
  last: null,
  blockers: [],
}

const SENT: SentContact = {
  contactId: 'k9',
  kind: 'PROPOSTA',
  url: 'https://web.whatsapp.com/send?phone=5544999998888&text=Proposta',
  message: 'Segue a proposta',
  locale: 'pt-BR',
  showcase: null,
  sentAt: '2026-12-02T13:00:00Z',
  undoUntil: '2026-12-02T13:00:10Z',
  followUp: null,
}

function renderPanel(closed = false) {
  const onSent = vi.fn()
  renderRoutes([{ path: '/', element: <ProposalPanel clientId="c1" closed={closed} onSent={onSent} /> }], '/')
  return onSent
}

describe('ProposalPanel', () => {
  beforeEach(() => {
    vi.mocked(fetchProposalOptions).mockReset().mockResolvedValue(OPTIONS)
    vi.mocked(previewProposal)
      .mockReset()
      .mockImplementation(async (_id, input) => ({
        message: `Nível ${input.tier}: ${input.setup} + ${input.monthly}`,
        blockers: [],
      }))
    vi.mocked(sendProposal).mockReset().mockResolvedValue(SENT)
    vi.mocked(openBlankTab).mockReset()
  })

  it('começa pelo nível 1 com o mínimo da tabela e marca o nível sugerido', async () => {
    renderPanel()

    expect(await screen.findByRole('radio', { name: /1 · Site Vitrine/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /3 · Site com Agenda e Painel sugerido/ })).not.toBeChecked()
    expect(screen.getByText('R$ 1.590 a R$ 2.550 + R$ 152 a R$ 218/mês')).toBeInTheDocument()
    expect(screen.getByLabelText('Criação, pagamento único (BRL)')).toHaveValue(497)
    expect(screen.getByLabelText('Mensalidade (BRL)')).toHaveValue(69)
    expect(await screen.findByText('Nível 1: 497 + 69')).toBeInTheDocument()
  })

  it('trocar o nível troca os valores e avisa que o sistema é feito à parte', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(await screen.findByRole('radio', { name: /Agenda e Painel/ }))

    expect(screen.getByLabelText('Criação, pagamento único (BRL)')).toHaveValue(1590)
    expect(screen.getByText(/negócio que trabalha com hora marcada/)).toBeInTheDocument()
    expect(screen.getByText(/sistema dos níveis 2 a 5 é feito à parte/)).toBeInTheDocument()
    expect(await screen.findByText('Nível 3: 1590 + 152')).toBeInTheDocument()
  })

  it('só envia o que está na prévia, e abre a conversa na aba do clique', async () => {
    const tab = { closed: false, opener: {} as unknown, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    const user = userEvent.setup()
    const onSent = renderPanel()
    await screen.findByText('Nível 1: 497 + 69')

    await user.clear(screen.getByLabelText('Mensalidade (BRL)'))
    expect(screen.getByRole('button', { name: 'Enviar proposta' })).toBeDisabled()
    expect(await screen.findByText('Nível 1: 497 + null')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar proposta' }))

    expect(sendProposal).toHaveBeenCalledWith('c1', { tier: 1, setup: 497, monthly: null })
    await waitFor(() => expect(onSent).toHaveBeenCalled())
    expect(onSent.mock.calls[0][0]).toEqual({ sent: SENT, copied: false, tabOpened: true })
    expect(tab.location.href).toBe(SENT.url)
  })

  it('sem nenhum valor não há prévia nem envio', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.clear(await screen.findByLabelText('Criação, pagamento único (BRL)'))
    await user.clear(screen.getByLabelText('Mensalidade (BRL)'))

    expect(screen.getByText(/Informe a criação, a mensalidade ou as duas/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar proposta' })).toBeDisabled()
  })

  it('backend recusa no envio: fecha a aba vazia e mostra o motivo', async () => {
    const tab = { closed: false, opener: null, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(sendProposal).mockRejectedValue(httpError(409, { detail: 'Este cliente recusou.' }))
    const user = userEvent.setup()
    renderPanel()
    await screen.findByText('Nível 1: 497 + 69')

    await user.click(screen.getByRole('button', { name: 'Enviar proposta' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Este cliente recusou.')
    expect(tab.close).toHaveBeenCalled()
  })

  it('antes da resposta mostra só o motivo, sem formulário', async () => {
    vi.mocked(fetchProposalOptions).mockResolvedValue({ ...OPTIONS, blockers: ['O cliente ainda não respondeu.'] })
    renderPanel()

    expect(await screen.findByText('O cliente ainda não respondeu.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enviar proposta' })).not.toBeInTheDocument()
  })

  it('volta com a última proposta; para quem já fechou, começa pelo próximo nível', async () => {
    const last = { tier: 1, setup: 450, monthly: 69, currency: 'BRL', sentAt: '2026-12-01T13:00:00Z' }
    vi.mocked(fetchProposalOptions).mockResolvedValue({ ...OPTIONS, last })
    renderPanel()

    expect(await screen.findByText(/Última proposta: nível 1, R\$ 450 \+ R\$ 69\/mês/)).toBeInTheDocument()
    expect(screen.getByLabelText('Criação, pagamento único (BRL)')).toHaveValue(450)
  })

  it('quem já fechou começa pelo nível sugerido', async () => {
    renderPanel(true)

    expect(await screen.findByRole('radio', { name: /Agenda e Painel/ })).toBeChecked()
    expect(screen.getByLabelText('Criação, pagamento único (BRL)')).toHaveValue(1590)
  })

  it('país sem tabela: valores em branco e o caminho para preencher', async () => {
    vi.mocked(fetchProposalOptions).mockResolvedValue({
      ...OPTIONS,
      countryName: 'Espanha',
      currency: 'EUR',
      hasPriceTable: false,
      tiers: [tier(1, 'Site Vitrine', null)],
      suggestedTier: 3,
    })
    renderPanel()

    expect(await screen.findByText(/Espanha ainda não tem tabela de preços/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/configuracoes')
    expect(screen.getByLabelText('Criação, pagamento único (EUR)')).toHaveValue(null)
  })
})
