import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchResultsPage } from './SearchResultsPage'
import {
  discardResult,
  fetchResults,
  getSearch,
  importResult,
  importResults,
  type Search,
  type SearchResult,
} from '../api/searches'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/searches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/searches')>()),
  getSearch: vi.fn(),
  fetchResults: vi.fn(),
  importResult: vi.fn(),
  importResults: vi.fn(),
  discardResult: vi.fn(),
}))

const SEARCH: Search = {
  id: 's1',
  countryCode: 'BR',
  countryName: 'Brasil',
  region: 'PR',
  city: 'Maringá',
  district: null,
  categoryLabel: 'padaria',
  placesType: 'bakery',
  textQuery: 'padaria, Maringá, PR, Brasil',
  filters: { semSite: true, comTelefone: false, notaMin: null, minAvaliacoes: null },
  status: 'DONE',
  requestsUsed: 3,
  resultsCount: 3,
  importedCount: 0,
  error: null,
  createdAt: '2026-11-28T15:00:00Z',
  finishedAt: '2026-11-28T15:00:05Z',
  mode: 'SIMPLES',
  requestBudget: null,
  cellsPlanned: 0,
  cellsDone: 0,
  cellsSplit: 0,
  outsideCity: 0,
  outsideCities: [],
}

function result(overrides: Partial<SearchResult>): SearchResult {
  return {
    id: 'r1',
    placeId: 'p1',
    displayName: 'Padaria Pão Quente',
    formattedAddress: 'Av. Brasil, 100, Maringá',
    phone: '+55 44 99999-1111',
    phoneType: 'MOBILE',
    whatsappLikely: true,
    websiteUri: null,
    websiteKind: 'NONE',
    rating: 4.6,
    ratingCount: 120,
    primaryType: 'bakery',
    googleMapsUri: 'https://maps.google.com/?cid=1',
    score: 70,
    discarded: false,
    importedClientId: null,
    doNotContact: false,
    known: null,
    ...overrides,
  }
}

const RESULTS = [
  result({}),
  result({
    id: 'r2',
    placeId: 'p2',
    displayName: 'Panificadora Estrela',
    websiteKind: 'SOCIAL',
    websiteUri: 'https://instagram.com/estrela',
    score: 30,
    known: { status: 'CONTATADO', since: '2026-11-12T13:00:00Z', clientId: 'c9' },
    importedClientId: 'c9',
  }),
  result({ id: 'r3', placeId: 'p3', displayName: 'Padaria Bom Dia', phone: null, phoneType: null, score: 40 }),
]

function renderPage() {
  return renderRoutes(
    [
      { path: '/buscas/:id', element: <SearchResultsPage /> },
      { path: '/clientes/:id', element: <p>cadastro aberto</p> },
    ],
    '/buscas/s1',
  )
}

describe('SearchResultsPage', () => {
  beforeEach(() => {
    vi.mocked(getSearch).mockReset().mockResolvedValue(SEARCH)
    vi.mocked(fetchResults).mockReset().mockResolvedValue(RESULTS)
    vi.mocked(importResult).mockReset()
    vi.mocked(importResults).mockReset()
    vi.mocked(discardResult).mockReset()
  })

  it('coluna Website: o endereço como no Maps, abrindo em aba nova; sem site, "—"; só http(s) vira link', async () => {
    vi.mocked(fetchResults).mockResolvedValue([
      result({ id: 'r1', placeId: 'p1', displayName: 'Marco Boutique', websiteKind: 'SITE',
        websiteUri: 'https://www.marcosboutiquedepao.com.br/', score: 30 }),
      result({ id: 'r2', placeId: 'p2', displayName: 'Pão de Mimo', websiteKind: 'SOCIAL',
        websiteUri: 'https://instagram.com/paodemimo/', score: 60 }),
      result({ id: 'r3', placeId: 'p3', displayName: 'Delicias Da Mari', websiteUri: null, score: 70 }),
      result({ id: 'r4', placeId: 'p4', displayName: 'Padaria Estranha', websiteKind: 'SITE',
        websiteUri: 'javascript:alert(1)', score: 10 }),
    ])
    renderPage()

    await screen.findByText('Marco Boutique')
    expect(screen.getByRole('columnheader', { name: 'Website' })).toBeInTheDocument()
    const site = within(screen.getByText('Marco Boutique').closest('tr')!).getByRole('link', {
      name: 'marcosboutiquedepao.com.br',
    })
    expect(site).toHaveAttribute('href', 'https://www.marcosboutiquedepao.com.br/')
    expect(site).toHaveAttribute('target', '_blank')
    expect(site).toHaveAttribute('rel', 'noopener noreferrer')
    expect(
      within(screen.getByText('Pão de Mimo').closest('tr')!).getByRole('link', { name: 'instagram.com/paodemimo' }),
    ).toBeInTheDocument()
    expect(within(screen.getByText('Delicias Da Mari').closest('tr')!).getByText('—')).toBeInTheDocument()
    const odd = within(screen.getByText('Padaria Estranha').closest('tr')!)
    expect(odd.getByText('javascript:alert(1)')).toBeInTheDocument()
    expect(odd.queryByRole('link', { name: /javascript/ })).not.toBeInTheDocument()
  })

  it('avisa quantos resultados de outra cidade ficaram de fora', async () => {
    vi.mocked(getSearch).mockResolvedValue({ ...SEARCH, outsideCity: 1 })
    renderPage()

    expect(await screen.findByText(/1 resultado\(s\) de outra cidade ficaram de fora/)).toBeInTheDocument()
    expect(screen.queryByText(/Nada em/)).not.toBeInTheDocument()
  })

  it('lista vazia porque o Google escreve a cidade de outro jeito: diz o nome certo', async () => {
    vi.mocked(getSearch).mockResolvedValue({
      ...SEARCH,
      city: 'Turim',
      resultsCount: 0,
      outsideCity: 60,
      outsideCities: [
        { name: 'Torino', count: 57 },
        { name: 'Moncalieri', count: 3 },
      ],
    })
    renderPage()

    expect(await screen.findByText(/60 resultado\(s\).*: Torino \(57\), Moncalieri \(3\)\./)).toBeInTheDocument()
    expect(screen.getByText(/Nada em “Turim”.*busque de novo por “Torino”/)).toBeInTheDocument()
  })

  it('cidade inteira mostra o andamento da grade e o teto', async () => {
    vi.mocked(getSearch).mockResolvedValue({
      ...SEARCH,
      mode: 'GRADE',
      status: 'RUNNING',
      textQuery: 'padaria em Maringá, PR, Brasil (cidade inteira)',
      requestBudget: 24,
      requestsUsed: 7,
      cellsPlanned: 8,
      cellsDone: 3,
      cellsSplit: 1,
    })
    renderPage()

    expect(await screen.findByText(/Grade: 3 de 8 célula\(s\)/)).toHaveTextContent(
      'Grade: 3 de 8 célula(s) · 1 dividida(s) · 7 de 24 requisições do teto',
    )
    expect(screen.getByRole('progressbar', { name: 'Células da grade feitas' })).toHaveAttribute('value', '3')
  })

  it('busca simples não mostra grade', async () => {
    renderPage()

    await screen.findByText('Padaria Pão Quente')
    expect(screen.queryByText(/Grade:/)).not.toBeInTheDocument()
  })

  it('lista com badges, marca de já contatado e a atribuição do Google', async () => {
    renderPage()

    const row = (await screen.findByText('Panificadora Estrela')).closest('tr')!
    expect(within(row).getByText('Só rede social')).toBeInTheDocument()
    expect(within(row).getByText('Já contatado em 12/11')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Abrir cadastro' })).toHaveAttribute('href', '/clientes/c9')
    expect(screen.getByText('Dados: Google Maps')).toBeInTheDocument()
    // Começa com os filtros do formulário da busca.
    expect(fetchResults).toHaveBeenCalledWith('s1', expect.objectContaining({ semSite: true }))
  })

  it('ordena por score e sem telefone não dá para importar', async () => {
    renderPage()

    await screen.findByText('Padaria Pão Quente')
    const names = screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[1].textContent)
    expect(names[0]).toContain('Padaria Pão Quente')
    expect(names[1]).toContain('Padaria Bom Dia')
    const noPhone = screen.getByText('Padaria Bom Dia').closest('tr')!
    expect(within(noPhone).getByRole('button', { name: 'Importar' })).toBeDisabled()
  })

  it('importar abre o cadastro pré-preenchido', async () => {
    vi.mocked(importResult).mockResolvedValue({ clientId: 'novo', alreadyImported: false })
    const user = userEvent.setup()
    renderPage()

    const row = (await screen.findByText('Padaria Pão Quente')).closest('tr')!
    await user.click(within(row).getByRole('button', { name: 'Importar' }))

    expect(importResult).toHaveBeenCalledWith('s1', 'r1')
    expect(await screen.findByText('cadastro aberto')).toBeInTheDocument()
  })

  it('importar em lote mostra quem ficou de fora e por quê', async () => {
    vi.mocked(importResults).mockResolvedValue({
      imported: [{ resultId: 'r1', businessName: 'Padaria Pão Quente', clientId: 'c1', alreadyImported: false, error: null }],
      skipped: [
        { resultId: 'rx', businessName: 'Padaria X', clientId: null, alreadyImported: false, error: 'Na lista "não contatar".' },
      ],
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByLabelText('Selecionar todos os importáveis'))
    await user.click(screen.getByRole('button', { name: 'Importar selecionados (1)' }))

    expect(importResults).toHaveBeenCalledWith('s1', ['r1'])
    expect(await screen.findByText(/1 importado/)).toBeInTheDocument()
    expect(screen.getByText('Padaria X: Na lista "não contatar".')).toBeInTheDocument()
  })

  it('busca em andamento atualiza sozinha e falha mostra o motivo', async () => {
    vi.mocked(getSearch)
      .mockResolvedValueOnce({ ...SEARCH, status: 'RUNNING', resultsCount: 0 })
      .mockResolvedValue({ ...SEARCH, status: 'FAILED', error: 'O Google recusou a chave — HTTP 403.' })
    vi.mocked(fetchResults).mockResolvedValue([])
    renderPage()

    expect(await screen.findByText(/Buscando no Google/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(/recusou a chave/)).toBeInTheDocument(), { timeout: 4000 })
  })

  it('descartar some da lista (e importar com erro mostra o motivo)', async () => {
    vi.mocked(discardResult).mockResolvedValue({ ...RESULTS[0], discarded: true })
    vi.mocked(importResult).mockRejectedValue(httpError(409, { detail: 'Sem telefone no Google.' }))
    const user = userEvent.setup()
    renderPage()

    const row = (await screen.findByText('Padaria Pão Quente')).closest('tr')!
    await user.click(within(row).getByRole('button', { name: 'Importar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem telefone no Google.')
    await user.click(within(row).getByRole('button', { name: 'Descartar' }))
    expect(discardResult).toHaveBeenCalledWith('r1', true)
  })
})
