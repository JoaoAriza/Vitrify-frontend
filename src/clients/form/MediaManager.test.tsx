import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fetchAmenityCatalog,
  removeMedia,
  uploadMedia,
  type Client,
  type ClientPayload,
  type MediaItem,
} from '../../api/clients'
import type { Country } from '../../api/reference'
import { httpError } from '../../test/http'
import { renderRoutes } from '../../test/renderRoutes'
import { ClientForm } from './ClientForm'
import { emptyClientForm, type ClientFormValues } from './formModel'
import { MediaManager } from './MediaManager'

vi.mock('../../api/reference', () => ({ inspectPhone: vi.fn() }))
vi.mock('../../api/clients', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/clients')>()),
  fetchAmenityCatalog: vi.fn(),
  uploadMedia: vi.fn(),
  removeMedia: vi.fn(),
}))

const COUNTRIES: Country[] = [
  {
    code: 'BR',
    name: 'Brasil',
    mapped: true,
    defaultLocale: 'pt-BR',
    altLocales: [],
    currency: 'BRL',
    defaultTimeZone: 'America/Sao_Paulo',
    singleTimeZone: false,
  },
]

const UPDATED = { id: 'c1', businessName: 'Navalha' } as Client

function item(id: string, slot: MediaItem['slot'], kind: MediaItem['kind'], durationMs: number | null = null): MediaItem {
  const url = `/api/clients/c1/media/${id}`
  return {
    id,
    slot,
    kind,
    width: 1280,
    height: 720,
    durationMs,
    url,
    posterUrl: kind === 'VIDEO' ? `${url}/poster` : null,
  }
}

function file(name: string, type: string, size = 1024) {
  const f = new File([new Uint8Array(16)], name, { type })
  // 200 MB de verdade pesaria no teste: só o tamanho importa para a checagem.
  Object.defineProperty(f, 'size', { value: size })
  return f
}

function renderManager(
  media: MediaItem[],
  values: Partial<ClientFormValues> = {},
  onChange = vi.fn(),
  onSubmit: (payload: ClientPayload) => Promise<unknown> = vi.fn(),
) {
  renderRoutes(
    [
      {
        path: '/',
        element: (
          <ClientForm
            defaultValues={{ ...emptyClientForm(), ...values }}
            countries={COUNTRIES}
            onSubmit={onSubmit}
            submitLabel="Salvar alterações"
            photo={<p>foto</p>}
            media={<MediaManager clientId="c1" media={media} hasPhoto={false} onChange={onChange} />}
          />
        ),
      },
    ],
    '/',
  )
  return onChange
}

describe('MediaManager', () => {
  // applyAccept: false — simula o usuário burlando o filtro do seletor de arquivos.
  const user = userEvent.setup({ applyAccept: false })

  beforeEach(() => {
    vi.mocked(fetchAmenityCatalog).mockReset().mockResolvedValue({ family: 'OTHER', groups: [] })
    vi.mocked(uploadMedia).mockReset().mockResolvedValue(UPDATED)
    vi.mocked(removeMedia).mockReset().mockResolvedValue(UPDATED)
  })

  it('envia o vídeo do fundo do topo e devolve o cadastro atualizado', async () => {
    const onChange = renderManager([], { heroMediaEnabled: true })

    const video = file('loja.mp4', 'video/mp4', 50 * 1024 * 1024)
    await user.upload(screen.getByLabelText('Arquivo do fundo do topo'), video)

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(UPDATED))
    expect(uploadMedia).toHaveBeenCalledWith('c1', 'HERO', video, expect.any(Function))
  })

  it('mostra o fundo e a galeria com a numeração da vitrine e remove pelo id', async () => {
    renderManager(
      [
        item('h1', 'HERO', 'VIDEO', 12_400),
        item('g1', 'GALLERY', 'PHOTO'),
        item('g2', 'GALLERY', 'VIDEO', 30_000),
        item('g3', 'GALLERY', 'PHOTO'),
      ],
      { heroMediaEnabled: true, galleryPhotosEnabled: true, galleryVideosEnabled: true },
    )

    expect(screen.getByAltText('Capa do vídeo do fundo')).toHaveAttribute('src', '/api/clients/c1/media/h1/poster')
    expect(screen.getByText('Vídeo · 0:12')).toBeInTheDocument()
    expect(screen.getByAltText('Foto 2')).toHaveAttribute('src', '/api/clients/c1/media/g3')
    expect(screen.getByAltText('Vídeo 1')).toHaveAttribute('src', '/api/clients/c1/media/g2/poster')
    expect(screen.getByText(/2 de 8 fotos, 1 de 3 vídeos/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remover vídeo 1' }))
    await waitFor(() => expect(removeMedia).toHaveBeenCalledWith('c1', 'g2'))
    await user.click(screen.getByRole('button', { name: 'Remover fundo' }))
    await waitFor(() => expect(removeMedia).toHaveBeenCalledWith('c1', 'h1'))
  })

  it.each([
    ['anim.gif', 'image/gif', 1024, 'Formato não suportado'],
    ['grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1, 'A foto pode ter no máximo 5 MB.'],
    ['longo.mov', 'video/quicktime', 200 * 1024 * 1024 + 1, 'O vídeo pode ter no máximo 200 MB.'],
  ])('recusa %s sem enviar', async (name, type, size, message) => {
    renderManager([])

    await user.upload(screen.getByLabelText('Arquivo da galeria'), file(name, type, size))

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(uploadMedia).not.toHaveBeenCalled()
  })

  it('galeria com 8 fotos: recusa a nona, mas ainda aceita vídeo', async () => {
    const eight = Array.from({ length: 8 }, (_, i) => item(`p${i}`, 'GALLERY', 'PHOTO'))
    renderManager(eight, { galleryPhotosEnabled: true })

    await user.upload(screen.getByLabelText('Arquivo da galeria'), file('nona.jpg', 'image/jpeg'))
    expect(screen.getByRole('alert')).toHaveTextContent('A galeria já tem 8 fotos (o máximo).')
    expect(uploadMedia).not.toHaveBeenCalled()

    const video = file('clipe.webm', 'video/webm')
    await user.upload(screen.getByLabelText('Arquivo da galeria'), video)
    await waitFor(() => expect(uploadMedia).toHaveBeenCalledWith('c1', 'GALLERY', video, expect.any(Function)))
  })

  it('mostra o erro do servidor (vídeo que não dá para ler)', async () => {
    vi.mocked(uploadMedia).mockRejectedValue(
      httpError(400, {
        detail: 'Não foi possível ler o vídeo. Envie um MP4, MOV ou WebM gravado pela câmera ou pelo celular.',
      }),
    )
    renderManager([])

    await user.upload(screen.getByLabelText('Arquivo da galeria'), file('estranho.mp4', 'video/mp4'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível ler o vídeo.')
  })

  it('avisa quando o fundo está desligado e as caixas vão no payload ao salvar', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderManager([item('h1', 'HERO', 'PHOTO')], {}, vi.fn(), onSubmit)

    expect(screen.getByText(/desligado \(marque a caixa acima e salve\)/)).toBeInTheDocument()
    await user.click(screen.getByLabelText(/Fundo do topo — foto ou vídeo/))
    expect(screen.queryByText(/desligado \(marque a caixa acima e salve\)/)).not.toBeInTheDocument()
    await user.click(screen.getByLabelText(/Vídeos na galeria/))

    await user.type(screen.getByLabelText('Nome do estabelecimento *'), 'Navalha')
    await user.type(screen.getByLabelText('Categoria *'), 'Barbearia')
    await user.type(screen.getByLabelText('Cidade *'), 'Maringá')
    await user.type(screen.getByLabelText('Telefone *'), '(44) 99999-8888')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      heroMediaEnabled: true,
      galleryPhotosEnabled: false,
      galleryVideosEnabled: true,
    })
  })
})
