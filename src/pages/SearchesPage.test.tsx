import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchesPage } from './SearchesPage'
import { fetchCountries } from '../api/reference'
import { createSearch, fetchMapsUsage, fetchPlaceTypes, listSearches, type Search } from '../api/searches'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/reference', () => ({ fetchCountries: vi.fn() }))
vi.mock('../api/searches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/searches')>()),
  createSearch: vi.fn(),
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
  requestsUsed: 3,
  createdAt: '2026-11-28T15:00:00Z',
} as Search

function renderPage() {
  return renderRoutes([{ path: '/buscas', element: <SearchesPage /> }], '/buscas')
}

describe('SearchesPage', () => {
  const open = vi.spyOn(window, 'open')

  beforeEach(() => {
    vi.mocked(fetchCountries).mockResolvedValue([
      { code: 'BR', name: 'Brasil' },
      { code: 'PT', name: 'Portugal' },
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
    })
    vi.mocked(createSearch).mockReset()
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
    await user.type(screen.getByLabelText('Estado / região'), 'PR')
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
    })
    await vi.waitFor(() => expect(tab.location.href).toBe('/buscas/nova'))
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
    expect(await screen.findByRole('link', { name: 'padaria Zona 7, Maringá, PR, Brasil' })).toHaveAttribute(
      'href',
      '/buscas/s1',
    )
  })
})
