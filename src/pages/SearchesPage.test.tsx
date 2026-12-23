import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchesPage } from './SearchesPage'
import { fetchCountries } from '../api/reference'
import {
  createSearch,
  estimateSearch,
  fetchMapsUsage,
  fetchPlaceTypes,
  listSearches,
  type Search,
  type SearchEstimate,
} from '../api/searches'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/reference', () => ({ fetchCountries: vi.fn() }))
vi.mock('../api/searches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/searches')>()),
  createSearch: vi.fn(),
  estimateSearch: vi.fn(),
  listSearches: vi.fn(),
  fetchPlaceTypes: vi.fn(),
  fetchMapsUsage: vi.fn(),
}))

const SEARCH = {
  id: 's1',
  textQuery: 'padaria Zona 7, Maringá, PR, Brasil',
  status: 'DONE',
  resultsCount: 42,
  importedCount: 3,
  deadSites: 2,
  withoutHours: 4,
  requestsUsed: 3,
  createdAt: '2026-11-28T15:00:00Z',
} as Search

const ESTIMATE: SearchEstimate = {
  formattedAddress: 'Maringá - PR, Brasil',
  widthKm: 15.3,
  heightKm: 15.6,
  initialCells: 4,
  cellKm: 7.8,
  minRequests: 4,
  maxWithoutSplit: 12,
  suggestedBudget: 24,
  remainingThisMonth: 780,
  monthlyLimit: 900,
  geocodingCached: false,
  maxDepth: 4,
}

function renderPage() {
  return renderRoutes([{ path: '/buscas', element: <SearchesPage /> }], '/buscas')
}

describe('SearchesPage', () => {
  const open = vi.spyOn(window, 'open')

  beforeEach(() => {
    vi.mocked(fetchCountries).mockResolvedValue([
      { code: 'BR', name: 'Brasil', defaultLocale: 'pt-BR' },
      { code: 'PT', name: 'Portugal', defaultLocale: 'pt-PT' },
      { code: 'GB', name: 'Reino Unido', defaultLocale: 'en' },
    ] as Awaited<ReturnType<typeof fetchCountries>>)
    vi.mocked(fetchPlaceTypes).mockResolvedValue([
      { label: 'Padaria', type: 'bakery' },
      { label: 'Barbearia', type: 'barber_shop' },
    ])
    vi.mocked(listSearches).mockResolvedValue([SEARCH])
    vi.mocked(fetchMapsUsage).mockResolvedValue({
      month: '2026-11',
      used: 120,
      freeTier: 1000,
      limit: 900,
      hardLimit: 900,
      remaining: 780,
      estimatedCostUsd: 0,
      blocked: false,
      resetsAt: '2026-12-01T08:00:00Z',
      keyConfigured: true,
      geocodingUsed: 2,
      geocodingFreeTier: 10000,
      geocodingLimit: 9000,
      detailsUsed: 10,
      detailsFreeTier: 1000,
      detailsLimit: 900,
      webUsed: 12,
      webFreeTier: 1000,
      webLimit: 900,
      webState: 'ON',
      exaUsed: 0,
      exaFreeTier: 2000,
      exaLimit: 2000,
      exaConfigured: false,
      webVia: 'TAVILY',
    })
    vi.mocked(createSearch).mockReset()
    vi.mocked(estimateSearch).mockReset()
    open.mockReset()
  })

  afterEach(() => open.mockReset())

  it('abre a aba no próprio clique, cria a busca e manda a aba para os resultados', async () => {
    const tab = { closed: false, location: { href: '' }, close: vi.fn() }
    open.mockReturnValue(tab as unknown as Window)
    vi.mocked(createSearch).mockResolvedValue({ ...SEARCH, id: 'nova', status: 'RUNNING' })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.type(screen.getByLabelText('Estado / região (opcional)'), 'PR')
    await user.type(screen.getByLabelText('Cidade'), 'Maringá')
    await user.type(screen.getByLabelText('Bairro (opcional)'), 'Zona 7')
    await user.click(screen.getByLabelText(/Só sem site/))
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(open).toHaveBeenCalledWith('/buscas/carregando', '_blank')
    expect(createSearch).toHaveBeenCalledWith({
      countryCode: 'BR',
      region: 'PR',
      city: 'Maringá',
      district: 'Zona 7',
      categoryLabel: 'padaria',
      placesType: 'bakery',
      filters: { semSite: true, comTelefone: false, notaMin: null, minAvaliacoes: null },
      mode: 'SIMPLES',
      requestBudget: null,
    })
    await vi.waitFor(() => expect(tab.location.href).toBe('/buscas/nova'))
  })

  it('fora do Brasil: a região é opcional e o tipo digitado vai no idioma do país', async () => {
    vi.mocked(createSearch).mockResolvedValue({ ...SEARCH, id: 'gb' })
    open.mockReturnValue(null)
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByText('Ex.: PR')).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Reino Unido' })
    await user.selectOptions(screen.getByLabelText('País'), 'GB')
    expect(screen.getByText('Pode ficar vazio: país e cidade bastam.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Cidade'), 'Birmingham')
    await user.selectOptions(screen.getByLabelText('Tipo de estabelecimento'), 'Outro (digitar)')
    expect(screen.getByText(/escreva em inglês/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Qual tipo?'), 'car detailing')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(createSearch).toHaveBeenCalledWith(
      expect.objectContaining({ countryCode: 'GB', region: null, city: 'Birmingham', categoryLabel: 'car detailing' }),
    )
  })

  it('cidade inteira: primeiro estima (sem aba, sem busca), depois confirma com o teto', async () => {
    const tab = { closed: false, location: { href: '' }, close: vi.fn() }
    open.mockReturnValue(tab as unknown as Window)
    vi.mocked(estimateSearch).mockResolvedValue(ESTIMATE)
    vi.mocked(createSearch).mockResolvedValue({ ...SEARCH, id: 'grade', status: 'RUNNING' })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.type(screen.getByLabelText('Bairro (opcional)'), 'Zona 7')
    await user.click(screen.getByLabelText(/Cidade inteira/))
    expect(screen.getByLabelText('Bairro (opcional)')).toBeDisabled()
    await user.type(screen.getByLabelText('Estado / região (opcional)'), 'PR')
    await user.type(screen.getByLabelText('Cidade'), 'Maringá')
    await user.click(screen.getByRole('button', { name: 'Estimar requisições' }))

    expect(estimateSearch).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'GRADE', district: null, city: 'Maringá', requestBudget: null }),
    )
    expect(open).not.toHaveBeenCalled()
    expect(createSearch).not.toHaveBeenCalled()
    const card = await screen.findByRole('region', { name: 'Estimativa: Maringá - PR, Brasil' })
    expect(card).toHaveTextContent('Área de ~15,3 × 15,6 km → grade de 4 célula(s) de ~7,8 km.')
    expect(card).toHaveTextContent('Sem dividir nenhumaaté 12')
    expect(card).toHaveTextContent('Usando o teto inteiro, fica dentro das 1.000 grátis do mês.')
    expect(screen.getByLabelText('Teto desta busca (requisições)')).toHaveValue(24)

    await user.clear(screen.getByLabelText('Teto desta busca (requisições)'))
    await user.type(screen.getByLabelText('Teto desta busca (requisições)'), '30')
    await user.click(screen.getByRole('button', { name: 'Confirmar e buscar (até 30 requisições)' }))

    expect(open).toHaveBeenCalledWith('/buscas/carregando', '_blank')
    expect(createSearch).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'GRADE', requestBudget: 30, district: null, placesType: 'bakery' }),
    )
    await vi.waitFor(() => expect(tab.location.href).toBe('/buscas/grade'))
  })

  it('cidade inteira: mudar a cidade invalida a estimativa', async () => {
    vi.mocked(estimateSearch).mockResolvedValue(ESTIMATE)
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.click(screen.getByLabelText(/Cidade inteira/))
    await user.type(screen.getByLabelText('Cidade'), 'Maringá')
    await user.click(screen.getByRole('button', { name: 'Estimar requisições' }))
    await screen.findByRole('region', { name: /Estimativa/ })

    await user.type(screen.getByLabelText('Cidade'), ' Velha')

    expect(screen.queryByRole('region', { name: /Estimativa/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Estimar requisições' })).toBeInTheDocument()
  })

  it('cidade inteira: teto acima da faixa grátis mostra o custo e a recusa do Geocoding aparece', async () => {
    vi.mocked(fetchMapsUsage).mockResolvedValue({
      month: '2026-11',
      used: 990,
      freeTier: 1000,
      limit: 1500,
      hardLimit: 2000,
      remaining: 510,
      estimatedCostUsd: 0,
      blocked: false,
      resetsAt: '2026-12-01T08:00:00Z',
      keyConfigured: true,
      geocodingUsed: 0,
      geocodingFreeTier: 10000,
      geocodingLimit: 9000,
      detailsUsed: 0,
      detailsFreeTier: 1000,
      detailsLimit: 900,
      webUsed: 0,
      webFreeTier: 1000,
      webLimit: 900,
      webState: 'NO_KEY',
      exaUsed: 0,
      exaFreeTier: 2000,
      exaLimit: 2000,
      exaConfigured: false,
      webVia: null,
    })
    vi.mocked(estimateSearch)
      .mockRejectedValueOnce(httpError(409, { detail: 'O Google não encontrou esta cidade.' }))
      .mockResolvedValueOnce({ ...ESTIMATE, geocodingCached: true })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.click(screen.getByLabelText(/Cidade inteira/))
    await user.type(screen.getByLabelText('Cidade'), 'Maringa')
    await user.click(screen.getByRole('button', { name: 'Estimar requisições' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('O Google não encontrou esta cidade.')

    await user.click(screen.getByRole('button', { name: 'Estimar requisições' }))
    const card = await screen.findByRole('region', { name: /Estimativa/ })
    // 990 usadas + 24 = 14 além das 1.000 grátis × US$ 0,035.
    expect(card).toHaveTextContent('Usando o teto inteiro, ~$0.49 além das 1.000 grátis do mês.')
    expect(card).toHaveTextContent('Cidade do cache: nenhuma consulta de Geocoding agora.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('cidade inteira: sem requisições suficientes no mês, não deixa confirmar', async () => {
    vi.mocked(estimateSearch).mockResolvedValue({ ...ESTIMATE, remainingThisMonth: 2, suggestedBudget: 2 })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.click(screen.getByLabelText(/Cidade inteira/))
    await user.type(screen.getByLabelText('Cidade'), 'Maringá')
    await user.click(screen.getByRole('button', { name: 'Estimar requisições' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('sobram 2 requisições no mês e a grade precisa de no mínimo 4')
    expect(screen.getByRole('button', { name: /Confirmar e buscar/ })).toBeDisabled()
  })

  it('texto livre vai sem tipo do Google', async () => {
    open.mockReturnValue({ closed: false, location: { href: '' }, close: vi.fn() } as unknown as Window)
    vi.mocked(createSearch).mockResolvedValue({ ...SEARCH, id: 'nova' })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.selectOptions(screen.getByLabelText('Tipo de estabelecimento'), 'Outro (digitar)')
    await user.type(screen.getByLabelText('Qual tipo?'), 'padaria artesanal')
    await user.type(screen.getByLabelText('Cidade'), 'Maringá')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(createSearch).toHaveBeenCalledWith(expect.objectContaining({ categoryLabel: 'padaria artesanal', placesType: null }))
  })

  it('recusada (cota, validação): fecha a aba vazia e mostra os motivos', async () => {
    const tab = { closed: false, location: { href: '' }, close: vi.fn() }
    open.mockReturnValue(tab as unknown as Window)
    vi.mocked(createSearch).mockRejectedValue(
      httpError(400, { detail: 'Verifique os campos destacados.', errors: { city: 'Informe a cidade.' } }),
    )
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('option', { name: 'Padaria' })
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('Informe a cidade.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Verifique os campos destacados.')
    expect(tab.close).toHaveBeenCalled()
  })

  it('mostra o uso do mês e as buscas anteriores', async () => {
    renderPage()

    const used = await screen.findByText('120')
    expect(used.parentElement).toHaveTextContent('Uso de novembro de 2026: 120 / 1.000 grátis (limite local 900)')
    expect(screen.getByText(/Geocoding \(cidade inteira\)/)).toHaveTextContent(
      'Geocoding (cidade inteira): 2 / 10.000 grátis (limite local 9.000)',
    )
    const link = await screen.findByRole('link', { name: 'padaria Zona 7, Maringá, PR, Brasil' })
    expect(link).toHaveAttribute('href', '/buscas/s1')
    expect(link.closest('tr')).toHaveTextContent('42 · 2 com site fora do ar · 4 sem horário no Google')
  })
})
