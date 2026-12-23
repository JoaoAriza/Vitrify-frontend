import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchResultsPage } from './SearchResultsPage'
import {
  decideWebLink,
  discardResult,
  fetchResults,
  getSearch,
  importResult,
  importResults,
  requestWebCheck,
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
  requestWebCheck: vi.fn(),
  decideWebLink: vi.fn(),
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
  deadSites: 0,
  withoutHours: 0,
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
  webCheck: {
    state: 'ON',
    running: false,
    checked: 0,
    pending: 0,
    sites: 0,
    toConfirm: 0,
    error: null,
    byExa: 0,
    via: 'TAVILY',
  },
}

const CHECK = SEARCH.webCheck!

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
    withoutHours: false,
    score: 70,
    discarded: false,
    importedClientId: null,
    doNotContact: false,
    known: null,
    web: null,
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
    vi.mocked(requestWebCheck).mockReset()
    vi.mocked(decideWebLink).mockReset()
  })

  it('site fora do ar: selo próprio, o endereço morto à mostra e quantos são', async () => {
    vi.mocked(getSearch).mockResolvedValue({ ...SEARCH, deadSites: 1 })
    vi.mocked(fetchResults).mockResolvedValue([
      result({ displayName: 'Sartoria Rita', websiteKind: 'DEAD', websiteUri: 'https://www.sartoria.it/', score: 80 }),
    ])
    renderPage()

    const row = within((await screen.findByText('Sartoria Rita')).closest('tr')!)
    expect(row.getByText('Site fora do ar')).toBeInTheDocument()
    expect(row.getByRole('link', { name: 'sartoria.it' })).toBeInTheDocument()
    expect(row.getByRole('button', { name: 'Importar' })).toBeEnabled()
    expect(screen.getByText('1 com site fora do ar')).toBeInTheDocument()
  })

  it('ficha sem horário: selo na linha, quantos são e o filtro só deles', async () => {
    vi.mocked(getSearch).mockResolvedValue({ ...SEARCH, withoutHours: 1 })
    vi.mocked(fetchResults).mockResolvedValue([
      result({ withoutHours: true }),
      result({ id: 'r2', placeId: 'p2', displayName: 'Panificadora Estrela' }),
    ])
    const user = userEvent.setup()
    renderPage()

    const row = within((await screen.findByText('Padaria Pão Quente')).closest('tr')!)
    expect(row.getByText('Sem horário no Google')).toBeInTheDocument()
    const other = within(screen.getByText('Panificadora Estrela').closest('tr')!)
    expect(other.queryByText('Sem horário no Google')).not.toBeInTheDocument()
    expect(screen.getByText('1 sem horário no Google')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Só sem horário' }))
    await waitFor(() =>
      expect(fetchResults).toHaveBeenLastCalledWith('s1', expect.objectContaining({ semHorario: true, semSite: true })),
    )
  })

  it('sem nenhum site fora do ar, não fala disso', async () => {
    renderPage()

    await screen.findByText('Padaria Pão Quente')
    expect(screen.queryByText(/fora do ar/)).not.toBeInTheDocument()
    expect(screen.queryByText(/sem horário no Google/i)).not.toBeInTheDocument()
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

  it('acompanha a verificação na web depois que a busca termina e relê a lista', async () => {
    vi.mocked(getSearch)
      .mockResolvedValueOnce({ ...SEARCH, webCheck: { ...CHECK, running: true, checked: 1, pending: 2 } })
      .mockResolvedValue({ ...SEARCH, webCheck: { ...CHECK, checked: 3, sites: 1, toConfirm: 1 } })
    renderPage()

    expect(await screen.findByText(/Conferindo na web quem parece não ter site: 1 de 3/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Verificados na web' })).toHaveAttribute('value', '1')
    expect(screen.queryByRole('button', { name: /Verificar/ })).not.toBeInTheDocument()

    await waitFor(
      () =>
        expect(screen.getByText(/Na web: 3 verificado/)).toHaveTextContent(
          'Na web: 3 verificado(s) · 1 com site que não está no Maps (fora da lista: desmarque “Só sem site” para ver) · 1 para você conferir',
        ),
      { timeout: 4000 },
    )
    expect(vi.mocked(fetchResults).mock.calls.length).toBeGreaterThan(1)
  })

  it('com a Tavily sem créditos, diz que a verificação segue pela Exa e quantos ela fez', async () => {
    vi.mocked(getSearch)
      .mockResolvedValueOnce({ ...SEARCH, webCheck: { ...CHECK, running: true, checked: 1, pending: 2, via: 'EXA' } })
      .mockResolvedValue({ ...SEARCH, webCheck: { ...CHECK, checked: 2, pending: 1, byExa: 1, via: 'EXA' } })
    renderPage()

    expect(
      await screen.findByText(/1 de 3 · pela Exa \(a Tavily está sem créditos ou no limite\)/),
    ).toBeInTheDocument()
    await waitFor(
      () => expect(screen.getByText(/Na web: 2 verificado/)).toHaveTextContent(/^Na web: 2 verificado\(s\) \(1 pela Exa, a reserva\)/),
      { timeout: 4000 },
    )
    expect(screen.getByText(/Usa 1 verificação por resultado, às vezes 2, pela Exa \(a reserva\)\./)).toBeInTheDocument()
  })

  it('site achado na web aparece na coluna Website; o duvidoso espera o "É dele"', async () => {
    vi.mocked(fetchResults).mockResolvedValue([
      result({
        id: 'r1',
        displayName: 'Save H2O',
        websiteKind: 'SITE',
        web: {
          website: { url: 'https://www.save-h2o.com', sure: true },
          instagram: { url: 'https://www.instagram.com/saveh2o', sure: false },
          facebook: null,
          checkedAt: '2026-12-03T12:00:00Z',
        },
      }),
      result({
        id: 'r2',
        placeId: 'p2',
        displayName: 'Sem Nada',
        web: { website: null, instagram: null, facebook: null, checkedAt: '2026-12-03T12:00:00Z' },
      }),
    ])
    vi.mocked(decideWebLink).mockResolvedValue(result({}))
    const user = userEvent.setup()
    renderPage()

    const row = within((await screen.findByText('Save H2O')).closest('tr')!)
    const site = row.getByRole('link', { name: 'save-h2o.com' })
    expect(site).toHaveAttribute('href', 'https://www.save-h2o.com')
    expect(site).toHaveAttribute('rel', 'noopener noreferrer')
    // O certo não pede confirmação; só dá para dizer que não é.
    expect(row.queryByRole('button', { name: 'save-h2o.com é de Save H2O' })).not.toBeInTheDocument()
    expect(row.getByText('Confira')).toBeInTheDocument()
    expect(within(screen.getByText('Sem Nada').closest('tr')!).getByText('nada na web')).toBeInTheDocument()

    await user.click(row.getByRole('button', { name: 'instagram.com/saveh2o é de Save H2O' }))
    expect(decideWebLink).toHaveBeenCalledWith('r1', 'INSTAGRAM', true)
    await waitFor(() => expect(row.getByRole('button', { name: 'save-h2o.com não é de Save H2O' })).toBeEnabled())
    await user.click(row.getByRole('button', { name: 'save-h2o.com não é de Save H2O' }))
    expect(decideWebLink).toHaveBeenLastCalledWith('r1', 'WEBSITE', false)
  })

  it('parou no meio: diz o motivo e o botão continua', async () => {
    vi.mocked(getSearch).mockResolvedValue({
      ...SEARCH,
      webCheck: { ...CHECK, checked: 2, pending: 5, error: 'Os créditos da Tavily acabaram neste mês.' },
    })
    vi.mocked(requestWebCheck).mockResolvedValue({
      ...SEARCH,
      webCheck: { ...CHECK, running: true, checked: 2, pending: 5 },
    })
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(/A verificação na web parou: Os créditos da Tavily/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Verificar 5 na web' }))

    expect(requestWebCheck).toHaveBeenCalledWith('s1')
    expect(await screen.findByText(/Conferindo na web.*2 de 7/)).toBeInTheDocument()
  })

  it('sem a chave da Tavily explica como ligar; desligada em Configurações não incomoda', async () => {
    vi.mocked(getSearch).mockResolvedValue({ ...SEARCH, webCheck: { ...CHECK, state: 'NO_KEY', pending: 4 } })
    const { unmount } = renderPage()
    expect(await screen.findByText(/4 resultado\(s\) podem ter site.*TAVILY_API_KEY/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Verificar/ })).not.toBeInTheDocument()
    unmount()

    vi.mocked(getSearch).mockResolvedValue({ ...SEARCH, webCheck: { ...CHECK, state: 'OFF', pending: 4 } })
    renderPage()
    await screen.findByText('Padaria Pão Quente')
    expect(screen.queryByText(/na web/i)).not.toBeInTheDocument()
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
