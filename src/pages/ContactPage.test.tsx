import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactPage } from './ContactPage'
import { getClient, type Client } from '../api/clients'
import {
  fetchContactPreview,
  fetchContacts,
  sendContact,
  undoContact,
  type ContactPreview,
  type ContactRecord,
} from '../api/contacts'
import { listTemplates } from '../api/templates'
import { copyImageToClipboard, openBlankTab } from '../contact/whatsapp'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/clients', () => ({ getClient: vi.fn() }))
vi.mock('../api/contacts', () => ({
  fetchContactPreview: vi.fn(),
  fetchContacts: vi.fn(),
  sendContact: vi.fn(),
  undoContact: vi.fn(),
}))
vi.mock('../api/templates', () => ({ listTemplates: vi.fn() }))
vi.mock('../api/doNotContact', () => ({ addClientToDoNotContact: vi.fn() }))
vi.mock('../contact/whatsapp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../contact/whatsapp')>()),
  copyImageToClipboard: vi.fn(),
  openBlankTab: vi.fn(),
}))

const CLIENT = {
  id: 'c1',
  businessName: 'Padaria da Vila',
  status: 'VITRINE_GERADA',
  source: 'MANUAL',
  locale: 'pt-BR',
  doNotContact: false,
} as Client

const PREVIEW: ContactPreview = {
  kind: 'AMOSTRA',
  locale: 'pt-BR',
  message: 'Olá! Tudo bem? Meu nome é João…',
  url: null,
  canSend: true,
  blockers: [],
  templateId: 't1',
  templateName: 'Primeiro contato',
  showcase: { id: 's1', templateCode: 'classico', version: 1, pngUrl: '/api/showcases/s1/png?device=mobile' },
  phoneType: 'MOBILE',
  whatsappEnabled: true,
  sentToday: 3,
  dailyCap: 20,
  nextAllowedAt: null,
}

function fakeTab() {
  return { closed: false, opener: {} as unknown, location: { href: '' }, close: vi.fn() }
}

function renderPage() {
  return renderRoutes([{ path: '/clientes/:id/contato', element: <ContactPage /> }], '/clientes/c1/contato')
}

describe('ContactPage', () => {
  beforeEach(() => {
    vi.mocked(getClient).mockReset().mockResolvedValue(CLIENT)
    vi.mocked(fetchContacts).mockReset().mockResolvedValue([])
    vi.mocked(fetchContactPreview).mockReset().mockResolvedValue(PREVIEW)
    vi.mocked(sendContact).mockReset()
    vi.mocked(undoContact).mockReset()
    vi.mocked(listTemplates).mockReset().mockResolvedValue([])
    vi.mocked(copyImageToClipboard).mockReset().mockResolvedValue()
    vi.mocked(openBlankTab).mockReset()
  })

  it('mostra a mensagem, a amostra e o contador do dia', async () => {
    renderPage()

    expect(await screen.findByText('Olá! Tudo bem? Meu nome é João…')).toBeInTheDocument()
    expect(screen.getByText('Hoje: 3 de 20')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Amostra que vai junto' })).toHaveAttribute('src', PREVIEW.showcase!.pngUrl)
    expect(screen.getByRole('link', { name: 'Baixar PNG' })).toHaveAttribute('download')
  })

  it('com bloqueio, lista o motivo e não deixa enviar', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      canSend: false,
      blockers: ['Limite de 20 primeiros contatos por dia atingido (20 hoje). Libera amanhã.'],
    })
    renderPage()

    expect(await screen.findByText(/Limite de 20 primeiros contatos/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar agora' })).toBeDisabled()
  })

  it('enviar: copia o PNG, abre a aba, registra e oferece desfazer', async () => {
    const tab = fakeTab()
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(sendContact).mockResolvedValue({
      contactId: 'k1',
      kind: 'AMOSTRA',
      url: 'https://wa.me/5544999998888?text=Ol%C3%A1',
      message: 'Olá',
      locale: 'pt-BR',
      showcase: PREVIEW.showcase,
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
    })
    vi.mocked(undoContact).mockResolvedValue({ id: 'k1', undone: true } as ContactRecord)
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(copyImageToClipboard).toHaveBeenCalledWith('/api/showcases/s1/png?device=mobile')
    expect(sendContact).toHaveBeenCalledWith('c1', { kind: 'AMOSTRA', showcaseId: 's1' })
    expect(tab.location.href).toBe('https://wa.me/5544999998888?text=Ol%C3%A1')
    expect(tab.opener).toBeNull()
    expect(await screen.findByText(/Primeiro contato registrado/)).toBeInTheDocument()
    expect(screen.getByText(/cole a imagem com Ctrl\+V/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Desfazer \(\d+ s\)/ }))
    await waitFor(() => expect(undoContact).toHaveBeenCalledWith('k1'))
  })

  it('backend recusa (409): fecha a aba vazia e mostra o motivo', async () => {
    const tab = fakeTab()
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(sendContact).mockRejectedValue(
      httpError(409, { detail: 'Intervalo mínimo de 3 min entre primeiros contatos: o próximo libera às 10:03:00.' }),
    )
    renderPage()

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Intervalo mínimo de 3 min')
    expect(tab.close).toHaveBeenCalled()
  })

  it('aba bloqueada pelo navegador: o envio vale e aparece o link para abrir', async () => {
    vi.mocked(openBlankTab).mockReturnValue(null)
    vi.mocked(copyImageToClipboard).mockRejectedValue(new Error('sem permissão'))
    vi.mocked(sendContact).mockResolvedValue({
      contactId: 'k1',
      kind: 'AMOSTRA',
      url: 'https://wa.me/5544999998888',
      message: '',
      locale: 'pt-BR',
      showcase: PREVIEW.showcase,
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
    })
    renderPage()

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByRole('link', { name: 'Abrir o WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5544999998888',
    )
    expect(screen.getByText(/use “Baixar PNG”/)).toBeInTheDocument()
  })

  it('depois do primeiro contato mostra a conversa e o histórico', async () => {
    vi.mocked(fetchContacts).mockResolvedValue([
      {
        id: 'k1',
        kind: 'AMOSTRA',
        locale: 'pt-BR',
        message: 'Olá! Tudo bem?',
        showcaseId: 's1',
        templateId: 't1',
        sentAt: '2026-11-28T13:00:00Z',
        undone: false,
        undoUntil: '2026-11-28T13:00:10Z',
      },
    ])
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      kind: 'TEXTO',
      message: '',
      url: 'https://wa.me/5544999998888',
    })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Conversa' })).toBeInTheDocument()
    // Habilita quando a prévia da conversa chega.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir conversa' })).toBeEnabled())
    expect(screen.queryByRole('button', { name: 'Enviar agora' })).not.toBeInTheDocument()
    expect(screen.getByText('Primeiro contato', { selector: 'strong' })).toBeInTheDocument()
  })
})
