import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PendingVideos } from './PendingVideos'
import { fetchPendingVideos, sendVideo, type PendingVideo } from '../api/videos'
import { openBlankTab } from '../contact/whatsapp'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/videos', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/videos')>()),
  fetchPendingVideos: vi.fn(),
  sendVideo: vi.fn(),
}))
vi.mock('../api/contacts', () => ({ undoContact: vi.fn() }))
vi.mock('../contact/whatsapp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../contact/whatsapp')>()),
  openBlankTab: vi.fn(),
}))

const READY: PendingVideo = {
  clientId: 'c1',
  businessName: 'Padaria da Vila',
  city: 'Maringá',
  countryCode: 'BR',
  locale: 'pt-BR',
  acceptedAt: '2026-12-02T15:00:00Z',
  showcaseId: 's1',
  videoStatus: 'PRONTO',
  videoError: null,
  ready: true,
}

function renderList() {
  return renderRoutes([{ path: '/', element: <PendingVideos /> }], '/')
}

describe('PendingVideos', () => {
  beforeEach(() => {
    vi.mocked(fetchPendingVideos).mockReset().mockResolvedValue([
      READY,
      { ...READY, clientId: 'c2', businessName: 'Barbearia do Zé', videoStatus: 'GERANDO', ready: false },
    ])
    vi.mocked(sendVideo).mockReset()
    vi.mocked(openBlankTab).mockReset()
  })

  it('vídeo ainda gerando fica desabilitado com o motivo', async () => {
    renderList()

    const row = (await screen.findByText('Barbearia do Zé')).closest('li')!
    expect(within(row).getByText(/Vídeo ainda sendo gerado/)).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Enviar vídeo' })).toBeDisabled()
  })

  it('sem vídeo: leva para escolher a vitrine', async () => {
    vi.mocked(fetchPendingVideos).mockResolvedValue([{ ...READY, showcaseId: null, videoStatus: null, ready: false }])
    renderList()

    const row = (await screen.findByText('Padaria da Vila')).closest('li')!
    expect(within(row).getByRole('link', { name: 'escolher a vitrine' })).toHaveAttribute(
      'href',
      '/clientes/c1/vitrines',
    )
    expect(within(row).getByRole('button', { name: 'Enviar vídeo' })).toBeDisabled()
  })

  it('enviar: abre a aba no clique, baixa o envio.mp4 e leva a aba para a conversa', async () => {
    const tab = { closed: false, opener: {}, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(sendVideo).mockResolvedValue({
      contactId: 'k1',
      waUrl: 'https://web.whatsapp.com/send?phone=5544999990001&text=Oi',
      videoUrl: '/api/showcases/s1/video?variant=envio',
      message: 'Oi',
      locale: 'pt-BR',
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
      followUp: null,
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('padaria-da-vila-video.mp4')
      expect(this.getAttribute('href')).toBe('/api/showcases/s1/video?variant=envio')
    })
    const user = userEvent.setup()
    renderList()

    const row = (await screen.findByText('Padaria da Vila')).closest('li')!
    await user.click(within(row).getByRole('button', { name: 'Enviar vídeo' }))

    expect(sendVideo).toHaveBeenCalledWith('c1')
    expect(click).toHaveBeenCalled()
    expect(tab.location.href).toBe('https://web.whatsapp.com/send?phone=5544999990001&text=Oi')
    expect(await screen.findByText(/Envio do vídeo registrado/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copiar frase de benefícios' })).not.toBeInTheDocument()
    click.mockRestore()
  })

  it('depois do vídeo: a frase de benefícios completa fica pronta para copiar', async () => {
    vi.mocked(openBlankTab).mockReturnValue({ closed: false, opener: {}, location: { href: '' }, close: vi.fn() } as unknown as Window)
    vi.mocked(sendVideo).mockResolvedValue({
      contactId: 'k1',
      waUrl: 'https://web.whatsapp.com/send?phone=5544999990001&text=Oi',
      videoUrl: '/api/showcases/s1/video?variant=envio',
      message: 'Oi',
      locale: 'pt-BR',
      sentAt: new Date().toISOString(),
      undoUntil: new Date(Date.now() + 10_000).toISOString(),
      followUp: 'O que o site traz para Padaria da Vila:\n• Mais chances de ser encontrado no Google',
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const user = userEvent.setup()
    // O user-event põe um clipboard de mentira no navigator: só observamos a escrita.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    renderList()

    const row = (await screen.findByText('Padaria da Vila')).closest('li')!
    await user.click(within(row).getByRole('button', { name: 'Enviar vídeo' }))
    expect(await screen.findByText(/Depois do vídeo: volte aqui/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copiar frase de benefícios' }))

    expect(writeText).toHaveBeenCalledWith(
      'O que o site traz para Padaria da Vila:\n• Mais chances de ser encontrado no Google',
    )
    expect(await screen.findByText(/Frase copiada/)).toBeInTheDocument()
    click.mockRestore()
  })

  it('recusado pelo backend: fecha a aba e mostra o motivo', async () => {
    const tab = { closed: false, opener: {}, location: { href: '' }, close: vi.fn() }
    vi.mocked(openBlankTab).mockReturnValue(tab as unknown as Window)
    vi.mocked(sendVideo).mockRejectedValue(httpError(409, { detail: 'Este cliente está na lista "não contatar".' }))
    const user = userEvent.setup()
    renderList()

    const row = (await screen.findByText('Padaria da Vila')).closest('li')!
    await user.click(within(row).getByRole('button', { name: 'Enviar vídeo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('não contatar')
    expect(tab.close).toHaveBeenCalled()
  })
})
