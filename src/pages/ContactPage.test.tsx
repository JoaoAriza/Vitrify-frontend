import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactPage } from './ContactPage'
import { getClient, type Client } from '../api/clients'
import { fetchContactPreview, fetchContacts, undoContact, type ContactPreview, type ContactRecord } from '../api/contacts'
import { fetchProposalOptions, type ProposalOptions } from '../api/proposals'
import { openQueueItem, pinToQueue, type QueueItem, type QueueOpened } from '../api/queue'
import { listTemplates } from '../api/templates'
import { copyImageToClipboard, copyTextToClipboard, downloadFile, openBlankTab } from '../contact/whatsapp'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/clients', () => ({ getClient: vi.fn() }))
vi.mock('../api/contacts', () => ({
  fetchContactPreview: vi.fn(),
  fetchContacts: vi.fn(),
  sendContact: vi.fn(),
  undoContact: vi.fn(),
}))
vi.mock('../api/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queue')>()),
  pinToQueue: vi.fn(),
  openQueueItem: vi.fn(),
}))
vi.mock('../api/templates', () => ({ listTemplates: vi.fn() }))
vi.mock('../api/proposals', () => ({ fetchProposalOptions: vi.fn(), previewProposal: vi.fn(), sendProposal: vi.fn() }))
vi.mock('../api/doNotContact', () => ({ addClientToDoNotContact: vi.fn() }))
vi.mock('../contact/whatsapp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../contact/whatsapp')>()),
  copyImageToClipboard: vi.fn(),
  copyTextToClipboard: vi.fn(),
  downloadFile: vi.fn(),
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
  showcase: {
    id: 's1',
    templateCode: 'classico',
    version: 1,
    pngUrl: '/api/showcases/s1/png?device=mobile',
    videoUrl: null,
    videoPosterUrl: null,
  },
  phoneType: 'MOBILE',
  whatsappEnabled: true,
  sentToday: 3,
  dailyCap: 20,
  nextAllowedAt: null,
  windowOpensAt: null,
  windowClosesAt: null,
  brakeReason: null,
  followUp: null,
  firstContactMode: 'IMAGEM',
  deadSite: null,
  googleHoursMissing: false,
  googleMapsUri: null,
}

const PINNED = { id: 'item1', clientId: 'c1' } as QueueItem

function opened(overrides: Partial<QueueOpened> = {}): QueueOpened {
  return {
    contactId: 'k1',
    itemId: 'item1',
    waUrl: 'https://web.whatsapp.com/send?phone=5544999998888&text=Ol%C3%A1',
    pngUrl: '/api/showcases/s1/png?device=mobile',
    message: 'Olá',
    locale: 'pt-BR',
    sentAt: new Date().toISOString(),
    undoUntil: new Date(Date.now() + 10_000).toISOString(),
    followUp: null,
    videoUrl: null,
    firstContactMode: 'IMAGEM',
    ...overrides,
  }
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
    vi.mocked(pinToQueue).mockReset().mockResolvedValue(PINNED)
    vi.mocked(openQueueItem).mockReset()
    vi.mocked(undoContact).mockReset()
    vi.mocked(listTemplates).mockReset().mockResolvedValue([])
    vi.mocked(fetchProposalOptions)
      .mockReset()
      .mockResolvedValue({ blockers: ['O cliente ainda não respondeu.'], last: null } as unknown as ProposalOptions)
    vi.mocked(copyImageToClipboard).mockReset().mockResolvedValue()
    vi.mocked(copyTextToClipboard).mockReset().mockResolvedValue()
    vi.mocked(downloadFile).mockReset()
    vi.mocked(openBlankTab).mockReset()
  })

  it('mostra a mensagem, a amostra e o contador do dia', async () => {
    renderPage()

    expect(await screen.findByText('Olá! Tudo bem? Meu nome é João…')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Proposta' })).not.toBeInTheDocument()
    expect(screen.getByText('Hoje: 3 de 20')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Amostra que vai junto' })).toHaveAttribute('src', PREVIEW.showcase!.pngUrl)
    expect(screen.getByRole('link', { name: 'Baixar PNG' })).toHaveAttribute('download')
  })

  it('só texto: some a amostra e o envio não copia imagem', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      message: 'Posso mandar um vídeo curto mostrando?',
      templateName: 'Primeiro contato só texto',
      firstContactMode: 'TEXTO',
    })
    vi.mocked(openBlankTab).mockReturnValue(fakeTab() as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened({ pngUrl: null, firstContactMode: 'TEXTO' }))
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('Posso mandar um vídeo curto mostrando?')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Amostra que vai junto' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByText(/No WhatsApp, é só enviar o texto/)).toBeInTheDocument()
    expect(copyImageToClipboard).not.toHaveBeenCalled()
  })

  it('site fora do ar: avisa por que a mensagem é outra', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({ ...PREVIEW, firstContactMode: 'TEXTO', deadSite: 'sartoria.it' })
    renderPage()

    expect(await screen.findByText(/leva a sartoria\.it, que está fora do ar: sai só texto/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'na ficha do Google' })).not.toBeInTheDocument() // sem ficha, sem link
  })

  it('ficha sem horário: avisa por que a mensagem é outra e leva à ficha para conferir', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      firstContactMode: 'TEXTO',
      googleHoursMissing: true,
      googleMapsUri: 'https://maps.google.com/?cid=7',
    })
    renderPage()

    expect(await screen.findByText(/A ficha do Google estava sem horário: sai só texto/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'na ficha do Google' })).toHaveAttribute('href', 'https://maps.google.com/?cid=7')
    expect(screen.queryByText(/fora do ar/)).not.toBeInTheDocument()
  })

  it('com vídeo: mostra o vídeo no lugar da amostra e o envio baixa o vídeo', async () => {
    const videoUrl = '/api/showcases/s1/video?variant=envio'
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      message: 'Segue um vídeo curto mostrando como ele fica no celular.',
      templateName: 'Primeiro contato com vídeo',
      showcase: { ...PREVIEW.showcase!, videoUrl, videoPosterUrl: '/api/showcases/s1/video?variant=poster' },
      firstContactMode: 'VIDEO',
    })
    vi.mocked(openBlankTab).mockReturnValue(fakeTab() as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened({ pngUrl: null, videoUrl, firstContactMode: 'VIDEO' }))
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByLabelText('Vídeo que vai junto')).toHaveAttribute('src', videoUrl)
    expect(screen.queryByRole('img', { name: 'Amostra que vai junto' })).not.toBeInTheDocument()
    expect(screen.getByText(/“Enviar agora” baixa o vídeo/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByText(/O vídeo do site foi baixado/)).toBeInTheDocument()
    expect(downloadFile).toHaveBeenCalledWith(videoUrl, 'padaria-da-vila-video.mp4')
    expect(copyImageToClipboard).not.toHaveBeenCalled()
  })

  it('com vídeo ainda não pronto: avisa no lugar dele', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      canSend: false,
      blockers: ['O vídeo ainda está sendo gerado (pendente). Volte em alguns minutos.'],
      firstContactMode: 'VIDEO',
    })
    renderPage()

    expect(await screen.findByText('O vídeo aparece aqui quando ficar pronto.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar agora' })).toBeDisabled()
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

  it('enviar agora: copia o PNG, abre a aba, fixa na fila, abre o item e oferece desfazer', async () => {
    const tab = fakeTab()
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened())
    vi.mocked(undoContact).mockResolvedValue({ id: 'k1', undone: true } as ContactRecord)
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(copyImageToClipboard).toHaveBeenCalledWith('/api/showcases/s1/png?device=mobile')
    expect(pinToQueue).toHaveBeenCalledWith('c1')
    expect(openQueueItem).toHaveBeenCalledWith('item1')
    expect(tab.location.href).toBe('https://web.whatsapp.com/send?phone=5544999998888&text=Ol%C3%A1')
    expect(tab.opener).toBeNull()
    expect(await screen.findByText(/Primeiro contato registrado/)).toBeInTheDocument()
    expect(screen.getByText(/cole a imagem com Ctrl\+V/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Desfazer \(\d+ s\)/ }))
    await waitFor(() => expect(undoContact).toHaveBeenCalledWith('k1'))
  })

  it('backend recusa (409): fecha a aba vazia e mostra o motivo', async () => {
    const tab = fakeTab()
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockRejectedValue(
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
    vi.mocked(openQueueItem).mockResolvedValue(
      opened({ waUrl: 'https://web.whatsapp.com/send?phone=5544999998888', message: '' }),
    )
    renderPage()

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByRole('link', { name: 'Abrir o WhatsApp' })).toHaveAttribute(
      'href',
      'https://web.whatsapp.com/send?phone=5544999998888',
    )
    expect(screen.getByText(/use “Baixar PNG”/)).toBeInTheDocument()
  })

  it('fora da janela: fixar põe o cliente no topo da fila de hoje', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      canSend: false,
      blockers: ['Fora da janela de envio agora: a próxima abre às 14:00.'],
      windowOpensAt: '2026-12-02T17:00:00Z',
    })
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/Fora da janela de envio agora/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar agora' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Fixar na fila de hoje' }))

    expect(pinToQueue).toHaveBeenCalledWith('c1')
    expect(await screen.findByText(/Fixado no topo da/)).toBeInTheDocument()
    expect(openQueueItem).not.toHaveBeenCalled()
  })

  it('depois do primeiro contato mostra a conversa, a proposta e o histórico', async () => {
    vi.mocked(listTemplates).mockResolvedValue([
      { id: 't1', locale: 'pt-BR', purpose: 'VIDEO', name: 'Envio do vídeo', body: '', isDefault: true, updatedAt: '' },
      { id: 't2', locale: 'pt-BR', purpose: 'PROPOSTA', name: 'Proposta', body: '', isDefault: true, updatedAt: '' },
      { id: 't3', locale: 'pt-BR', purpose: 'SITE_FORA_DO_AR', name: 'Fora', body: '', isDefault: true, updatedAt: '' },
      { id: 't4', locale: 'pt-BR', purpose: 'SEM_HORARIO', name: 'Horário', body: '', isDefault: true, updatedAt: '' },
    ])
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
        followUp: null,
        firstContactMode: 'TEXTO',
      },
    ])
    vi.mocked(fetchContactPreview).mockResolvedValue({
      ...PREVIEW,
      kind: 'TEXTO',
      message: '',
      url: 'https://web.whatsapp.com/send?phone=5544999998888',
    })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Conversa' })).toBeInTheDocument()
    // Habilita quando a prévia da conversa chega.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir conversa' })).toBeEnabled())
    expect(screen.queryByRole('button', { name: 'Enviar agora' })).not.toBeInTheDocument()
    expect(screen.getByText('Primeiro contato', { selector: 'strong' })).toBeInTheDocument()
    expect(await screen.findByText('O cliente ainda não respondeu.')).toBeInTheDocument()
    // O da proposta (precisa do nível e dos valores) e o do site fora do ar (só primeiro contato) não aparecem aqui.
    const options = [...(screen.getByLabelText('Texto pronto') as HTMLSelectElement).options].map((o) => o.text)
    expect(options).toEqual(['Nenhum — só abrir a conversa', 'Envio do vídeo (vídeo)'])
  })

  it('mostra na prévia a frase de benefícios que vai depois da imagem', async () => {
    vi.mocked(fetchContactPreview).mockResolvedValue({ ...PREVIEW, followUp: 'Um site próprio ajuda a Padaria…' })
    renderPage()

    expect(await screen.findByText('Um site próprio ajuda a Padaria…')).toBeInTheDocument()
    expect(screen.getByText('Depois da imagem · frase de benefícios')).toBeInTheDocument()
  })

  it('sem template de benefícios, não aparece frase nem botão de copiar', async () => {
    vi.mocked(openBlankTab).mockReturnValue(fakeTab() as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened())
    renderPage()

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByText(/Primeiro contato registrado/)).toBeInTheDocument()
    expect(screen.queryByText(/frase de benefícios/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copiar frase de benefícios' })).not.toBeInTheDocument()
  })

  it('depois do envio: copia a frase de benefícios sob demanda (a imagem vai primeiro)', async () => {
    vi.mocked(openBlankTab).mockReturnValue(fakeTab() as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened({ followUp: 'Um site próprio ajuda a Padaria…' }))
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }))

    expect(await screen.findByText(/Depois da imagem: volte aqui/)).toBeInTheDocument()
    // Só a imagem foi copiada no clique de envio.
    expect(copyImageToClipboard).toHaveBeenCalled()
    expect(copyTextToClipboard).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Copiar frase de benefícios' }))

    expect(copyTextToClipboard).toHaveBeenCalledWith('Um site próprio ajuda a Padaria…')
    expect(await screen.findByText(/Frase copiada: cole no WhatsApp/)).toBeInTheDocument()
  })

  it('não deu para copiar a frase: pede para selecionar o texto', async () => {
    vi.mocked(openBlankTab).mockReturnValue(fakeTab() as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue(opened({ followUp: 'Um site próprio…' }))
    vi.mocked(copyTextToClipboard).mockRejectedValue(new Error('sem permissão'))
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }))
    await user.click(await screen.findByRole('button', { name: 'Copiar frase de benefícios' }))

    expect(await screen.findByText(/selecione o texto acima/)).toBeInTheDocument()
  })

  it('o histórico guarda a frase de benefícios preparada no envio', async () => {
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
        followUp: 'Um site próprio ajuda a Padaria…',
        firstContactMode: 'IMAGEM',
      },
    ])
    vi.mocked(fetchContactPreview).mockResolvedValue({ ...PREVIEW, kind: 'TEXTO', message: '', url: null })
    renderPage()

    expect(await screen.findByText('Frase de benefícios')).toBeInTheDocument()
    expect(screen.getByText('Um site próprio ajuda a Padaria…')).toBeInTheDocument()
  })
})
