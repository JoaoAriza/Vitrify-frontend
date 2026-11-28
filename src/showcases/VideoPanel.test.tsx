import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VideoPanel } from './VideoPanel'
import { regenerateVideo, type Showcase } from '../api/showcases'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/showcases', () => ({ regenerateVideo: vi.fn() }))

const BASE: Showcase = {
  id: 's1',
  clientId: 'c1',
  templateCode: 'minimal',
  version: 2,
  slug: 'navalha-minimal-x',
  previewUrl: '/preview/navalha-minimal-x',
  pngDesktopUrl: '/api/showcases/s1/png?device=desktop',
  pngMobileUrl: '/api/showcases/s1/png?device=mobile',
  zipUrl: '/api/showcases/s1/zip',
  pngReady: true,
  zipReady: true,
  videoStatus: 'PENDENTE',
  videoAttempts: 0,
  videoError: null,
  videoDurationMs: null,
  videoUrl: null,
  videoMasterUrl: null,
  videoPosterUrl: null,
  createdAt: '2026-11-28T10:00:00Z',
}

function renderPanel(showcase: Partial<Showcase>, isLatest = true) {
  return renderRoutes([{ path: '/', element: <VideoPanel showcase={{ ...BASE, ...showcase }} isLatest={isLatest} /> }], '/')
}

describe('VideoPanel', () => {
  beforeEach(() => {
    vi.mocked(regenerateVideo).mockReset().mockResolvedValue({ ...BASE, videoStatus: 'PENDENTE' })
  })

  it('pronto: player com pôster, download do envio e o lembrete do aceite', () => {
    renderPanel({
      videoStatus: 'PRONTO',
      videoDurationMs: 12_000,
      videoUrl: '/api/showcases/s1/video?variant=envio',
      videoMasterUrl: '/api/showcases/s1/video?variant=master',
      videoPosterUrl: '/api/showcases/s1/video?variant=poster',
    })

    const video = document.querySelector('video')!
    expect(video).toHaveAttribute('src', '/api/showcases/s1/video?variant=master')
    expect(video).toHaveAttribute('poster', '/api/showcases/s1/video?variant=poster')
    expect(video).toHaveAttribute('preload', 'none')
    expect(screen.getByRole('link', { name: 'Baixar envio.mp4' })).toHaveAttribute(
      'href',
      '/api/showcases/s1/video?variant=envio',
    )
    expect(screen.getByText(/12 s/)).toBeInTheDocument()
    expect(screen.getByText(/depois que ele aceitar a amostra/)).toBeInTheDocument()
  })

  it('erro: mostra o motivo e "Tentar de novo" põe na fila de novo', async () => {
    renderPanel({ videoStatus: 'ERRO', videoAttempts: 3, videoError: 'FFmpeg falhou (código 1): …' })

    expect(screen.getByRole('alert')).toHaveTextContent('3 tentativas')
    expect(screen.getByRole('alert')).toHaveTextContent('FFmpeg falhou')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(regenerateVideo).toHaveBeenCalledWith('s1')
  })

  it('gerando: avisa que leva minutos', () => {
    renderPanel({ videoStatus: 'GERANDO' })

    expect(screen.getByRole('status')).toHaveTextContent('alguns minutos')
  })

  it('versão antiga pendente: explica que não será gerado e não oferece regerar', () => {
    renderPanel({ videoStatus: 'ERRO', videoError: 'x' }, false)

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })
})
