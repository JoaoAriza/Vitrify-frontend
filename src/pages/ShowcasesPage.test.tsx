import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShowcasesPage } from './ShowcasesPage'
import { getClient, type Client, type TemplateCode } from '../api/clients'
import { generateShowcases, listShowcases, requestVideo, type Showcase } from '../api/showcases'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/clients', () => ({ getClient: vi.fn() }))
vi.mock('../api/showcases', () => ({ listShowcases: vi.fn(), generateShowcases: vi.fn(), requestVideo: vi.fn() }))

const CLIENT = {
  id: 'c1',
  businessName: 'Barbearia Navalha',
  status: 'NOVO',
  source: 'MANUAL',
} as Client

function showcase(template: TemplateCode, version: number, video = false): Showcase {
  const id = `${template}-v${version}`
  return {
    id,
    clientId: 'c1',
    templateCode: template,
    version,
    slug: `navalha-${id}`,
    previewUrl: `/preview/navalha-${id}`,
    pngDesktopUrl: `/api/showcases/${id}/png?device=desktop`,
    pngMobileUrl: `/api/showcases/${id}/png?device=mobile`,
    zipUrl: `/api/showcases/${id}/zip`,
    pngReady: true,
    zipReady: true,
    videoStatus: video ? 'PENDENTE' : null,
    videoAttempts: 0,
    videoError: null,
    videoDurationMs: null,
    videoUrl: null,
    videoMasterUrl: null,
    videoDiscardedAt: null,
    videoPosterUrl: null,
    createdAt: '2026-11-28T10:00:00Z',
  }
}

const version = (v: number, video?: TemplateCode) =>
  (['classico', 'moderno', 'minimal'] as const).map((template) => showcase(template, v, template === video))

function renderPage() {
  return renderRoutes([{ path: '/clientes/:id/vitrines', element: <ShowcasesPage /> }], '/clientes/c1/vitrines')
}

describe('ShowcasesPage', () => {
  beforeEach(() => {
    vi.mocked(getClient).mockReset().mockResolvedValue(CLIENT)
    vi.mocked(listShowcases).mockReset().mockResolvedValue([])
    vi.mocked(generateShowcases).mockReset()
  })

  it('sem vitrines: explica e gera os 3 modelos', async () => {
    vi.mocked(generateShowcases).mockResolvedValue({ version: 1, showcases: version(1), problems: [] })
    renderPage()

    expect(await screen.findByText(/Nenhuma vitrine ainda/)).toBeInTheDocument()
    vi.mocked(listShowcases).mockResolvedValue(version(1))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Gerar vitrines' }))

    expect(generateShowcases).toHaveBeenCalledWith('c1')
    const cards = await screen.findAllByRole('article')
    expect(cards).toHaveLength(3)
    const classico = cards[0]
    expect(within(classico).getByRole('heading', { name: 'Clássico' })).toBeInTheDocument()
    expect(within(classico).getByTitle(/Prévia Clássico/)).toHaveAttribute('src', '/preview/navalha-classico-v1')
    // Sem allow-scripts: a prévia nunca executa script.
    expect(within(classico).getByTitle(/Prévia Clássico/)).toHaveAttribute('sandbox', 'allow-same-origin')
    expect(within(classico).getByRole('link', { name: 'ZIP' })).toHaveAttribute('href', '/api/showcases/classico-v1/zip')
    // Nenhum vídeo sozinho: cada modelo espera a escolha.
    expect(screen.getByText(/o vídeo é feito só dele/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Gerar vídeo do modelo/ })).toHaveLength(3)
    expect(screen.queryByText('vídeo pendente')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gerar nova versão' })).toBeInTheDocument()
  })

  it('escolher um modelo põe o vídeo nele e os outros passam a oferecer a troca', async () => {
    vi.mocked(listShowcases).mockResolvedValue(version(1))
    vi.mocked(requestVideo).mockResolvedValue(showcase('moderno', 1, true))
    renderPage()
    const user = userEvent.setup()

    const button = await screen.findByRole('button', { name: 'Gerar vídeo do modelo Moderno' })
    vi.mocked(listShowcases).mockResolvedValue(version(1, 'moderno'))
    await user.click(button)

    expect(requestVideo).toHaveBeenCalledWith('moderno-v1')
    expect(await screen.findByText('vídeo pendente')).toBeInTheDocument()
    const [classico, moderno, minimal] = screen.getAllByRole('article')
    expect(within(moderno).getByText('Na fila para gerar.')).toBeInTheDocument()
    expect(within(classico).getByText('O vídeo está no Moderno.')).toBeInTheDocument()
    expect(within(minimal).getByRole('button', { name: /Trocar para este/ })).toBeInTheDocument()
    expect(screen.queryByText(/o vídeo é feito só dele/)).not.toBeInTheDocument()
  })

  it('versão antiga não oferece gerar vídeo', async () => {
    vi.mocked(listShowcases).mockResolvedValue([...version(2), ...version(1)])
    renderPage()

    await userEvent.setup().selectOptions(await screen.findByRole('combobox'), '1')

    await waitFor(() => expect(screen.queryByRole('button', { name: /Gerar vídeo/ })).not.toBeInTheDocument())
    expect(screen.queryByText(/o vídeo é feito só dele/)).not.toBeInTheDocument()
  })

  it('celular troca o tamanho da prévia e o link do PNG', async () => {
    vi.mocked(listShowcases).mockResolvedValue(version(1))
    renderPage()
    const user = userEvent.setup()

    const [classico] = await screen.findAllByRole('article')
    expect(within(classico).getByRole('link', { name: 'PNG desktop' })).toHaveAttribute(
      'href',
      '/api/showcases/classico-v1/png?device=desktop',
    )
    await user.click(screen.getByRole('button', { name: 'Celular' }))

    expect(within(classico).getByRole('link', { name: 'PNG celular' })).toHaveAttribute(
      'href',
      '/api/showcases/classico-v1/png?device=mobile',
    )
    expect(within(classico).getByTitle(/Celular/)).toHaveStyle({ width: '390px' })
  })

  it('mostra a versão atual e permite ver as anteriores', async () => {
    vi.mocked(listShowcases).mockResolvedValue([...version(2), ...version(1)])
    renderPage()
    const user = userEvent.setup()

    expect(await screen.findByTitle(/Prévia Moderno/)).toHaveAttribute('src', '/preview/navalha-moderno-v2')
    await user.selectOptions(screen.getByRole('combobox'), '1')

    await waitFor(() =>
      expect(screen.getByTitle(/Prévia Moderno/)).toHaveAttribute('src', '/preview/navalha-moderno-v1'),
    )
  })

  it('vitrines geradas sem imagem: avisa o motivo', async () => {
    vi.mocked(generateShowcases).mockResolvedValue({
      version: 1,
      showcases: version(1),
      problems: ['O Chromium do Playwright não está instalado.'],
    })
    renderPage()

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Gerar vitrines' }))

    expect(await screen.findByText(/as imagens não: O Chromium do Playwright não está instalado/)).toBeInTheDocument()
  })
})
