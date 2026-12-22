import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from './AppLayout'
import { fetchMe } from '../api/auth'
import { fetchQueueToday, type QueueToday } from '../api/queue'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/auth')>()),
  fetchMe: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('../api/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queue')>()),
  fetchQueueToday: vi.fn(),
}))

const TODAY: QueueToday = {
  date: '2026-12-07',
  status: null,
  generatedAt: null,
  startedAt: null,
  generatesAt: '07:00:00',
  ownerTimeZone: 'America/Sao_Paulo',
  sentToday: 0,
  dailyCap: 20,
  configuredCap: 20,
  brakeActive: false,
  brakeReason: null,
  nextAllowedAt: null,
  hourlyCap: 5,
  hourlyLimited: false,
  nextReleaseAt: null,
  items: [],
  review: [],
}

function renderLayout() {
  return renderRoutes(
    [{ path: '/', element: <AppLayout />, children: [{ index: true, element: <p>Conteúdo do painel</p> }] }],
    '/',
  )
}

describe('AppLayout', () => {
  const scrollTo = vi.fn()

  beforeEach(() => {
    vi.mocked(fetchMe).mockReset().mockResolvedValue({ email: 'dono@example.com', role: 'ADMIN', passwordChanged: true })
    vi.mocked(fetchQueueToday).mockReset().mockResolvedValue(TODAY)
    scrollTo.mockReset()
    vi.stubGlobal('scrollTo', scrollTo)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('as telas ficam no menu lateral; no topo, o contador, Configurações e a conta', async () => {
    renderLayout()

    expect(await screen.findByText('Conteúdo do painel')).toBeInTheDocument()
    const side = within(screen.getByRole('navigation', { name: 'Principal' }))
    expect(side.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Painel',
      'Buscas',
      'Fila do dia',
      'Respostas',
      'Clientes',
      'Relatórios',
    ])
    expect(side.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page')

    const top = within(screen.getByRole('banner'))
    expect(top.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/configuracoes')
    expect(await top.findByText(/Enviados hoje 0\/20/)).toBeInTheDocument()
    expect(top.getByText('dono@example.com')).toBeInTheDocument()
    expect(top.getByRole('button', { name: 'Sair' })).toBeInTheDocument()
  })

  it('a logo volta para o topo da página', async () => {
    const user = userEvent.setup()
    renderLayout()

    await user.click(await screen.findByRole('button', { name: 'Vitrify' }))

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(screen.getByText('Conteúdo do painel')).toBeInTheDocument()
  })
})
