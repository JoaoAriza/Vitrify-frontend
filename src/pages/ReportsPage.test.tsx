import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportsPage } from './ReportsPage'
import { fetchCountries } from '../api/reference'
import {
  fetchByDimension,
  fetchFunnel,
  fetchMapsUsage,
  fetchQueueReport,
  fetchRefusalReasons,
  fetchSendTiming,
  fetchSummary,
  fetchTimeseries,
  type ReportSummary,
} from '../api/reports'
import { listSearches } from '../api/searches'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/reference', () => ({ fetchCountries: vi.fn() }))
vi.mock('../api/searches', () => ({ listSearches: vi.fn() }))
vi.mock('../api/reports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/reports')>()),
  fetchSummary: vi.fn(),
  fetchFunnel: vi.fn(),
  fetchByDimension: vi.fn(),
  fetchRefusalReasons: vi.fn(),
  fetchTimeseries: vi.fn(),
  fetchSendTiming: vi.fn(),
  fetchQueueReport: vi.fn(),
  fetchMapsUsage: vi.fn(),
}))

const SUMMARY: ReportSummary = {
  searches: 2,
  leadsFound: 60,
  registered: 6,
  showcasesGenerated: 5,
  sent: 4,
  responded: 3,
  responseRate: 75,
  accepted: 1,
  acceptRate: 25,
  closed: 1,
  closeRate: 25,
  refused: 2,
  dealValue: [{ currency: 'BRL', total: 1500 }],
  monthlyValue: [
    { currency: 'BRL', total: 152 },
    { currency: 'EUR', total: 49 },
  ],
  avgHoursToResponse: 16.3,
  avgDaysToClose: 8,
}

function renderPage(path = '/relatorios') {
  return renderRoutes([{ path: '/relatorios', element: <ReportsPage /> }], path)
}

describe('ReportsPage', () => {
  beforeAll(() => {
    // O ResponsiveContainer do Recharts mede com ResizeObserver, que o jsdom não tem.
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
  })

  beforeEach(() => {
    vi.mocked(fetchCountries).mockResolvedValue([
      { code: 'BR', name: 'Brasil' },
      { code: 'MX', name: 'México' },
    ] as Awaited<ReturnType<typeof fetchCountries>>)
    vi.mocked(listSearches).mockResolvedValue([])
    vi.mocked(fetchSummary).mockReset().mockResolvedValue(SUMMARY)
    vi.mocked(fetchFunnel).mockReset().mockResolvedValue([
      { key: 'ENCONTRADOS', label: 'Encontrados', count: 60 },
      { key: 'ENVIADOS', label: 'Primeiro contato', count: 4 },
      { key: 'FECHARAM', label: 'Fecharam', count: 1 },
    ])
    vi.mocked(fetchByDimension).mockReset().mockResolvedValue([
      { key: 'moderno', sent: 2, responded: 1, accepted: 1, closed: 1, refused: 0, responseRate: 50, acceptRate: 50, closeRate: 50 },
    ])
    vi.mocked(fetchRefusalReasons).mockReset().mockResolvedValue([{ key: 'SEM_INTERESSE', count: 1 }])
    vi.mocked(fetchTimeseries).mockReset().mockResolvedValue([{ period: '2026-11-02', sent: 2, accepted: 1 }])
    vi.mocked(fetchSendTiming).mockReset().mockResolvedValue({
      byWeekday: [{ key: 'MON', sent: 1, responded: 1, responseRate: 100 }],
      byHour: [{ key: '10', sent: 2, responded: 1, responseRate: 50 }],
    })
    vi.mocked(fetchQueueReport).mockReset().mockResolvedValue({
      from: '2026-11-01',
      to: '2026-11-30',
      days: [{ date: '2026-11-02', selected: 4, sent: 2, skipped: 1, postponed: 1, cap: 20, brakeActive: false }],
      brakeDays: 1,
      avgMinutesReleaseToSend: 10,
    })
    vi.mocked(fetchMapsUsage).mockReset().mockResolvedValue([
      { month: '2026-11', sku: 'TEXT_SEARCH_ENTERPRISE', requests: 1100, freeTier: 1000, estimatedCostUsd: 3.5 },
    ])
  })

  it('mostra os KPIs da coorte com as bases das taxas', async () => {
    renderPage()

    const response = (await screen.findByText('Taxa de resposta')).closest('div')!
    expect(within(response).getByText('75%')).toBeInTheDocument()
    expect(within(response).getByText('3 de 4')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.500,00')).toBeInTheDocument()
    const monthly = screen.getByText('Mensalidades').closest('div')!
    expect(within(monthly).getByText(/R\$\s152,00\s+€\s49,00/)).toBeInTheDocument()
    expect(screen.getByText('16,3 h')).toBeInTheDocument()
    expect(screen.getByText('8 dias')).toBeInTheDocument()
  })

  it('filtros na URL valem para todos os relatórios', async () => {
    const user = userEvent.setup()
    renderPage('/relatorios?periodo=tudo')

    await screen.findByText('Taxa de resposta')
    expect(fetchSummary).toHaveBeenLastCalledWith(expect.objectContaining({ from: null, to: null, country: null }))

    await user.selectOptions(screen.getByLabelText('País'), 'México')
    await waitFor(() => expect(fetchSummary).toHaveBeenLastCalledWith(expect.objectContaining({ country: 'MX' })))
    expect(fetchFunnel).toHaveBeenLastCalledWith(expect.objectContaining({ country: 'MX' }))
    expect(fetchQueueReport).toHaveBeenLastCalledWith(expect.objectContaining({ country: 'MX' }))

    await user.type(screen.getByLabelText('Cidade'), 'Maringá{Enter}')
    await waitFor(() =>
      expect(fetchSummary).toHaveBeenLastCalledWith(expect.objectContaining({ country: 'MX', city: 'Maringá' })),
    )

    await user.selectOptions(screen.getByLabelText('Período'), 'Personalizado')
    await user.type(screen.getByLabelText('De'), '2026-11-01')
    await waitFor(() => expect(fetchSummary).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-01' })))

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(fetchSummary).toHaveBeenLastCalledWith(expect.objectContaining({ country: null, city: null })))
  })

  it('cada cartão tem a tabela e a dimensão do aceite troca', async () => {
    const user = userEvent.setup()
    renderPage()

    const funnel = await screen.findByRole('region', { name: 'Funil' })
    await user.click(await within(funnel).findByText('Ver tabela'))
    expect(within(funnel).getByRole('cell', { name: 'Primeiro contato' })).toBeInTheDocument()

    const refusals = screen.getByRole('region', { name: 'Motivos de recusa' })
    await user.click(await within(refusals).findByText('Ver tabela'))
    expect(within(refusals).getByRole('cell', { name: 'Sem interesse' })).toBeInTheDocument()

    const acceptance = screen.getByRole('region', { name: 'Aceite da amostra por dimensão' })
    await user.click(await within(acceptance).findByText('Ver tabela'))
    expect(within(acceptance).getByRole('cell', { name: 'Moderno' })).toBeInTheDocument()
    await user.click(within(acceptance).getByRole('button', { name: 'País' }))
    await waitFor(() => expect(fetchByDimension).toHaveBeenLastCalledWith(expect.anything(), 'country'))

    const google = screen.getByRole('region', { name: 'Uso do Google Places' })
    await user.click(await within(google).findByText('Ver tabela'))
    expect(within(google).getByRole('cell', { name: '$3.50' })).toBeInTheDocument()

    const queue = screen.getByRole('region', { name: 'Fila do dia' })
    expect(await within(queue).findByText(/Freio de qualidade ligado em 1 dia/)).toBeInTheDocument()
  })

  it('por mensagem, compara quantos responderam (e não o aceite)', async () => {
    const user = userEvent.setup()
    renderPage()
    const card = await screen.findByRole('region', { name: 'Aceite da amostra por dimensão' })
    const row = { accepted: 1, closed: 0, refused: 0, acceptRate: 5, closeRate: 0 }
    vi.mocked(fetchByDimension).mockResolvedValue([
      { ...row, key: 'IMAGEM', sent: 20, responded: 2, responseRate: 10 },
      { ...row, key: 'TEXTO', sent: 20, responded: 5, responseRate: 25 },
    ])

    await user.click(within(card).getByRole('button', { name: 'Mensagem' }))

    const byMessage = await screen.findByRole('region', { name: 'Resposta por tipo de mensagem' })
    await user.click(await within(byMessage).findByText('Ver tabela'))
    expect(await within(byMessage).findByRole('row', { name: /Só texto 20 5 .* 25%/ })).toBeInTheDocument()
    expect(within(byMessage).getByRole('row', { name: /Texto \+ imagem 20 2 .* 10%/ })).toBeInTheDocument()
  })

  it('exporta os três CSVs dos meus dados', async () => {
    renderPage()

    expect(await screen.findByRole('link', { name: 'Cadastros' })).toHaveAttribute('href', '/api/reports/export.csv?type=clientes')
    expect(screen.getByRole('link', { name: 'Envios' })).toHaveAttribute('href', '/api/reports/export.csv?type=envios')
    expect(screen.getByRole('link', { name: 'Resultados' })).toHaveAttribute('href', '/api/reports/export.csv?type=resultados')
  })
})
