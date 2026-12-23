import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueuePage } from './QueuePage'
import {
  fetchQueueToday,
  generateQueue,
  moveQueueItem,
  openQueueItem,
  pinToQueue,
  skipQueueItem,
  startQueue,
  type QueueItem,
  type QueueToday,
} from '../api/queue'
import { copyImageToClipboard, downloadFile, openBlankTab } from '../contact/whatsapp'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queue')>()),
  fetchQueueToday: vi.fn(),
  generateQueue: vi.fn(),
  startQueue: vi.fn(),
  pauseQueue: vi.fn(),
  resumeQueue: vi.fn(),
  skipQueueItem: vi.fn(),
  replaceQueueItem: vi.fn(),
  moveQueueItem: vi.fn(),
  pinToQueue: vi.fn(),
  openQueueItem: vi.fn(),
}))
vi.mock('../api/contacts', () => ({ undoContact: vi.fn() }))
vi.mock('../contact/whatsapp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../contact/whatsapp')>()),
  copyImageToClipboard: vi.fn(),
  downloadFile: vi.fn(),
  openBlankTab: vi.fn(),
}))

function item(overrides: Partial<QueueItem>): QueueItem {
  return {
    id: 'i1',
    clientId: 'c1',
    businessName: 'Padaria da Vila',
    category: 'Padaria',
    city: 'Maringá',
    countryCode: 'BR',
    locale: 'pt-BR',
    clientTimeZone: 'America/Sao_Paulo',
    status: 'NA_FILA',
    reason: 'SCORE',
    position: 1,
    postponeCount: 0,
    priorityScore: 0,
    releasedAt: null,
    sentAt: null,
    skipReason: null,
    message: 'Olá! Tudo bem? Meu nome é João…',
    showcaseId: 's1',
    pngUrl: '/api/showcases/s1/png?device=mobile',
    windowOpen: true,
    windowClosesAt: '2026-12-02T14:30:00Z',
    windowOpensAt: null,
    openingHours: true,
    blockers: [],
    contactId: null,
    undoUntil: null,
    followUp: null,
    videoUrl: null,
    videoPosterUrl: null,
    firstContactMode: 'IMAGEM',
    deadSite: null,
    googleHoursMissing: false,
    googleMapsUri: null,
    ...overrides,
  }
}

function queue(overrides: Partial<QueueToday> = {}): QueueToday {
  return {
    date: '2026-12-02',
    status: 'EM_ANDAMENTO',
    generatedAt: '2026-12-02T10:00:00Z',
    startedAt: '2026-12-02T11:00:00Z',
    generatesAt: '07:00:00',
    ownerTimeZone: 'America/Sao_Paulo',
    sentToday: 7,
    dailyCap: 20,
    configuredCap: 20,
    brakeActive: false,
    brakeReason: null,
    nextAllowedAt: null,
    hourlyCap: 5,
    hourlyLimited: false,
    nextReleaseAt: null,
    items: [],
    review: [],
    ...overrides,
  }
}

const RELEASED = item({ id: 'r1', clientId: 'cr', businessName: 'Pastelaria PT', status: 'LIBERADO', locale: 'pt-PT' })
const A = item({ id: 'a', clientId: 'ca', businessName: 'Padaria A', position: 2, reason: 'ADIADO', postponeCount: 1 })
const B = item({
  id: 'b',
  clientId: 'cb',
  businessName: 'Barbearia B',
  position: 3,
  windowOpen: false,
  windowClosesAt: null,
  windowOpensAt: '2026-12-02T17:00:00Z',
  openingHours: false,
})

function renderPage() {
  return renderRoutes([{ path: '/fila', element: <QueuePage /> }], '/fila')
}

describe('QueuePage', () => {
  beforeEach(() => {
    vi.mocked(fetchQueueToday).mockReset().mockResolvedValue(queue({ items: [RELEASED, A, B] }))
    for (const fn of [generateQueue, startQueue, skipQueueItem, moveQueueItem, pinToQueue, openQueueItem]) {
      vi.mocked(fn).mockReset()
    }
    vi.mocked(copyImageToClipboard).mockReset().mockResolvedValue()
    vi.mocked(downloadFile).mockReset()
    vi.mocked(openBlankTab).mockReset()
  })

  it('mostra o contador, o liberado e quem está na fila com a janela de cada um', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Agora: Pastelaria PT' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Enviados hoje 7/20 · liberado: Pastelaria PT')
    const waiting = within(screen.getByRole('list'))
    expect(waiting.getAllByRole('listitem')).toHaveLength(2)
    expect(waiting.getByText('Adiado 1×')).toBeInTheDocument()
    // 17:00Z = 14:00 em São Paulo (com o dia da semana se não for hoje no relógio da máquina).
    expect(waiting.getByText(/^Janela abre (\S+ )?14:00$/)).toBeInTheDocument()
    // Só a Barbearia B não tem horário no cadastro: a janela dela é a padrão, e a tela avisa.
    expect(waiting.getAllByText(/sem horário no cadastro: janela padrão/)).toHaveLength(1)
  })

  it('abrir WhatsApp: copia o PNG, abre a aba, registra no backend e oferece desfazer', async () => {
    const tab = { closed: false, opener: {} as unknown, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue({
      contactId: 'k1',
      itemId: 'r1',
      waUrl: 'https://web.whatsapp.com/send?phone=351912345678&text=Ol%C3%A1',
      pngUrl: RELEASED.pngUrl!,
      message: 'Olá',
      locale: 'pt-PT',
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
      followUp: 'Um site próprio ajuda a Pastelaria PT…',
      videoUrl: null,
      firstContactMode: 'IMAGEM',
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Abrir WhatsApp' }))

    expect(copyImageToClipboard).toHaveBeenCalledWith(RELEASED.pngUrl)
    expect(openQueueItem).toHaveBeenCalledWith('r1')
    expect(tab.location.href).toBe('https://web.whatsapp.com/send?phone=351912345678&text=Ol%C3%A1')
    expect(await screen.findByRole('button', { name: /Desfazer \(\d+ s\)/ })).toBeInTheDocument()
    // Depois da imagem: a frase de benefícios fica pronta para copiar.
    expect(screen.getByRole('button', { name: 'Copiar frase de benefícios' })).toBeInTheDocument()
  })

  it('só texto: não copia imagem nenhuma e diz o que fazer quando ele aceitar', async () => {
    const released = item({
      ...RELEASED,
      pngUrl: null,
      firstContactMode: 'TEXTO',
      message: 'Posso mandar um vídeo curto mostrando?',
    })
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ items: [released] }))
    const tab = { closed: false, opener: {} as unknown, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue({
      contactId: 'k1',
      itemId: 'r1',
      waUrl: 'https://web.whatsapp.com/send?phone=351912345678&text=Ol%C3%A1',
      pngUrl: null,
      message: 'Posso mandar um vídeo curto mostrando?',
      locale: 'pt-PT',
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
      followUp: null,
      videoUrl: null,
      firstContactMode: 'TEXTO',
    })
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/com o texto: é só enviar/)).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abrir WhatsApp' }))

    expect(await screen.findByText(/Se ele disser que sim, registre “amostra aceita”/)).toBeInTheDocument()
    expect(copyImageToClipboard).not.toHaveBeenCalled()
    expect(downloadFile).not.toHaveBeenCalled()
    expect(screen.queryByText(/Baixar PNG/)).not.toBeInTheDocument()
  })

  it('site fora do ar: diz por que sai só texto e leva à ficha do Google para conferir', async () => {
    const released = item({
      ...RELEASED,
      pngUrl: null,
      firstContactMode: 'TEXTO',
      deadSite: 'sartoria.it',
      googleMapsUri: 'https://maps.google.com/?cid=1',
    })
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ items: [released, A] }))
    renderPage()

    expect(await screen.findByText(/O link do site no Google leva a sartoria\.it, que está fora do ar/)).toBeInTheDocument()
    const maps = screen.getByRole('link', { name: 'na ficha do Google' }) // só no dele, não no da Padaria A
    expect(maps).toHaveAttribute('href', 'https://maps.google.com/?cid=1')
    expect(maps).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText(/com o texto: é só enviar/)).toBeInTheDocument()
  })

  it('ficha sem horário: diz por que sai só texto e leva à ficha do Google para conferir', async () => {
    const released = item({
      ...RELEASED,
      pngUrl: null,
      firstContactMode: 'TEXTO',
      googleHoursMissing: true,
      googleMapsUri: 'https://maps.google.com/?cid=2',
    })
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ items: [released, A] }))
    renderPage()

    expect(await screen.findByText(/A ficha do Google estava sem horário: sai só texto/)).toBeInTheDocument()
    const maps = screen.getByRole('link', { name: 'na ficha do Google' }) // só no dele, não no da Padaria A
    expect(maps).toHaveAttribute('href', 'https://maps.google.com/?cid=2')
    expect(maps).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('com vídeo: mostra o vídeo, baixa o envio.mp4 ao abrir o WhatsApp e não copia imagem', async () => {
    const videoUrl = '/api/showcases/s1/video?variant=envio'
    const released = item({
      ...RELEASED,
      pngUrl: null,
      videoUrl,
      videoPosterUrl: '/api/showcases/s1/video?variant=poster',
      firstContactMode: 'VIDEO',
      followUp: 'Um site próprio ajuda a Pastelaria PT…',
    })
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ items: [released] }))
    const tab = { closed: false, opener: {} as unknown, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockResolvedValue({
      contactId: 'k1',
      itemId: 'r1',
      waUrl: 'https://web.whatsapp.com/send?phone=351912345678&text=Ol%C3%A1',
      pngUrl: null,
      videoUrl,
      message: 'Segue um vídeo curto de como fica no telemóvel.',
      locale: 'pt-PT',
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
      followUp: 'Um site próprio ajuda a Pastelaria PT…',
      firstContactMode: 'VIDEO',
    })
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/Baixa o vídeo e abre o WhatsApp Web/)).toBeInTheDocument()
    expect(screen.getByLabelText('Vídeo de Pastelaria PT')).toHaveAttribute('src', videoUrl)
    expect(screen.getByText('Depois do vídeo · frase de benefícios')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abrir WhatsApp' }))

    expect(await screen.findByText(/O vídeo do site foi baixado/)).toBeInTheDocument()
    expect(downloadFile).toHaveBeenCalledWith(videoUrl, 'pastelaria-pt-video.mp4')
    expect(copyImageToClipboard).not.toHaveBeenCalled()
    expect(tab.location.href).toBe('https://web.whatsapp.com/send?phone=351912345678&text=Ol%C3%A1')
    expect(screen.getByRole('link', { name: 'Baixar o vídeo de novo' })).toHaveAttribute('href', videoUrl)
    expect(screen.getByRole('button', { name: 'Copiar frase de benefícios' })).toBeInTheDocument()
  })

  it('com vídeo ainda sendo gerado: avisa e não deixa abrir o WhatsApp', async () => {
    const blocker = 'O vídeo ainda está sendo gerado (gerando). Volte em alguns minutos.'
    const released = item({ ...RELEASED, pngUrl: null, firstContactMode: 'VIDEO', blockers: [blocker] })
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ items: [released] }))
    renderPage()

    expect(await screen.findByText('Vídeo sendo gerado…')).toBeInTheDocument()
    expect(screen.getByText(blocker)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir WhatsApp' })).toBeDisabled()
  })

  it('a prévia do liberado mostra a frase de benefícios que vai depois da imagem', async () => {
    vi.mocked(fetchQueueToday).mockResolvedValue(
      queue({ items: [{ ...RELEASED, followUp: 'Um site próprio ajuda a Pastelaria PT…' }, A, B] }),
    )
    renderPage()

    expect(await screen.findByText('Um site próprio ajuda a Pastelaria PT…')).toBeInTheDocument()
    expect(screen.getByText('Depois da imagem · frase de benefícios')).toBeInTheDocument()
  })

  it('trava do backend recusa: fecha a aba vazia e mostra o motivo', async () => {
    const tab = { closed: false, opener: {}, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(openQueueItem).mockRejectedValue(
      httpError(409, { detail: 'Limite de 20 primeiros contatos por dia atingido (20 hoje). Libera amanhã.' }),
    )
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Abrir WhatsApp' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Limite de 20 primeiros contatos')
    expect(tab.close).toHaveBeenCalled()
  })

  it('revisão: subir, pular e o enviar-agora de quem está fora da janela fica desabilitado', async () => {
    vi.mocked(moveQueueItem).mockResolvedValue(queue({ items: [RELEASED, B, A] }))
    vi.mocked(skipQueueItem).mockResolvedValue(queue({ items: [RELEASED, B] }))
    const user = userEvent.setup()
    renderPage()

    const rowB = (await screen.findByText('Barbearia B')).closest('li')!
    expect(within(rowB).getByRole('button', { name: 'Enviar agora' })).toBeDisabled()
    await user.click(within(rowB).getByRole('button', { name: 'Subir Barbearia B' }))
    expect(moveQueueItem).toHaveBeenCalledWith('b', 1)

    const rowA = (await screen.findByText('Padaria A')).closest('li')!
    await user.click(within(rowA).getByRole('button', { name: 'Pular' }))
    expect(skipQueueItem).toHaveBeenCalledWith('a')
    await waitFor(() => expect(screen.queryByText('Padaria A')).not.toBeInTheDocument())
  })

  it('antes da geração: diz o horário e oferece gerar agora; gerada: iniciar o dia', async () => {
    vi.mocked(fetchQueueToday).mockResolvedValue(queue({ status: null, items: [] }))
    vi.mocked(generateQueue).mockResolvedValue(queue({ status: 'GERADA', items: [A] }))
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/A fila de hoje é gerada às 07:00/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gerar agora' }))

    expect(await screen.findByRole('button', { name: 'Iniciar dia' })).toBeInTheDocument()
    expect(screen.getByText('Padaria A')).toBeInTheDocument()
  })

  it('freio ligado e adiados 3 vezes para revisar (fixar hoje)', async () => {
    vi.mocked(fetchQueueToday).mockResolvedValue(
      queue({
        dailyCap: 10,
        brakeActive: true,
        brakeReason: 'Freio de qualidade: 2 bloqueios/denúncias em 7 dias. O limite diário caiu pela metade até 07/12.',
        review: [{ clientId: 'cz', businessName: 'Mercado Z', category: 'Mercado', city: 'Maringá', postponeCount: 3 }],
      }),
    )
    vi.mocked(pinToQueue).mockResolvedValue(item({ id: 'z', clientId: 'cz', reason: 'FIXADO' }))
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/caiu pela metade até 07\/12/)).toHaveTextContent('hoje: 10')
    await user.click(screen.getByRole('button', { name: 'Fixar hoje' }))
    expect(pinToQueue).toHaveBeenCalledWith('cz')
  })
})
