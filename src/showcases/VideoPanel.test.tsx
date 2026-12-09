import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VideoPanel } from './VideoPanel'
import { requestVideo, type Showcase } from '../api/showcases'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/showcases', () => ({ requestVideo: vi.fn() }))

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
  videoDiscardedAt: null,
  createdAt: '2026-11-28T10:00:00Z',
}

function renderPanel(showcase: Partial<Showcase>, isLatest = true, other?: Partial<Showcase>) {
  const props = {
    showcase: { ...BASE, ...showcase },
    isLatest,
    other: other && { ...BASE, id: 's2', templateCode: 'classico' as const, ...other },
  }
  return renderRoutes([{ path: '/', element: <VideoPanel {...props} /> }], '/')
}

describe('VideoPanel', () => {
  beforeEach(() => {
    vi.mocked(requestVideo).mockReset().mockResolvedValue({ ...BASE, videoStatus: 'PENDENTE' })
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

  it('pronto sem master (vídeos novos): a prévia toca o envio', () => {
    renderPanel({
      videoStatus: 'PRONTO',
      videoUrl: '/api/showcases/s1/video?variant=envio',
      videoPosterUrl: '/api/showcases/s1/video?variant=poster',
    })

    expect(document.querySelector('video')).toHaveAttribute('src', '/api/showcases/s1/video?variant=envio')
  })

  it('apagado pela limpeza: explica por que sumiu e deixa gerar de novo', async () => {
    renderPanel({ videoStatus: null, videoDiscardedAt: '2026-12-10T12:00:00Z' })

    expect(screen.getByRole('status')).toHaveTextContent(/O vídeo foi apagado em .+ para liberar espaço/)
    expect(screen.getByRole('status')).toHaveTextContent('o cliente saiu do funil')
    await userEvent.setup().click(screen.getByRole('button', { name: /Gerar vídeo do modelo/ }))

    expect(requestVideo).toHaveBeenCalledWith('s1')
  })

  it('erro: mostra o motivo e "Tentar de novo" põe na fila de novo', async () => {
    renderPanel({ videoStatus: 'ERRO', videoAttempts: 3, videoError: 'FFmpeg falhou (código 1): …' })

    expect(screen.getByRole('alert')).toHaveTextContent('3 tentativas')
    expect(screen.getByRole('alert')).toHaveTextContent('FFmpeg falhou')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(requestVideo).toHaveBeenCalledWith('s1')
  })

  it('gerando: avisa que leva minutos', () => {
    renderPanel({ videoStatus: 'GERANDO' })

    expect(screen.getByRole('status')).toHaveTextContent('alguns minutos')
  })

  it('versão antiga pendente: explica que não será gerado e não oferece regerar', () => {
    renderPanel({ videoStatus: 'ERRO', videoError: 'x' }, false)

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
  })

  it('sem vídeo na versão: "Gerar vídeo" põe este modelo na fila', async () => {
    renderPanel({ videoStatus: null })

    await userEvent.setup().click(screen.getByRole('button', { name: 'Gerar vídeo do modelo Minimal' }))

    expect(requestVideo).toHaveBeenCalledWith('s1')
  })

  it('outro modelo com o vídeo pronto: trocar avisa que ele é apagado', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    renderPanel({ videoStatus: null }, true, { videoStatus: 'PRONTO' })

    expect(screen.getByText('O vídeo está no Clássico.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Trocar para este/ }))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('O vídeo do Clássico é apagado'))
    expect(requestVideo).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: /Trocar para este/ }))
    expect(requestVideo).toHaveBeenCalledWith('s1')
    confirm.mockRestore()
  })

  it('outro modelo ainda na fila: troca sem perguntar, não há o que perder', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    renderPanel({ videoStatus: null }, true, { videoStatus: 'PENDENTE' })

    await userEvent.setup().click(screen.getByRole('button', { name: /Trocar para este/ }))

    expect(confirm).not.toHaveBeenCalled()
    expect(requestVideo).toHaveBeenCalledWith('s1')
    confirm.mockRestore()
  })

  it('outro modelo sendo gerado: diz para esperar, sem botão', () => {
    renderPanel({ videoStatus: null }, true, { videoStatus: 'GERANDO' })

    expect(screen.getByText(/O vídeo do Clássico está sendo gerado/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('versão antiga sem vídeo: não mostra nada', () => {
    renderPanel({ videoStatus: null }, false)

    expect(screen.queryByText('Vídeo')).not.toBeInTheDocument()
  })

  it('recusado pelo backend: mostra o motivo', async () => {
    vi.mocked(requestVideo).mockRejectedValue(
      httpError(409, { detail: 'O vídeo de outro modelo está sendo gerado agora. Espere terminar para trocar.' }),
    )
    renderPanel({ videoStatus: null })

    await userEvent.setup().click(screen.getByRole('button', { name: /Gerar vídeo/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Espere terminar para trocar')
  })
})
