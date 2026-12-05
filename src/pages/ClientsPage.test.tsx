import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientsPage } from './ClientsPage'
import { listClients, type ClientSummary } from '../api/clients'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/clients', () => ({ listClients: vi.fn() }))

const PADARIA: ClientSummary = {
  id: 'c1',
  source: 'MANUAL',
  businessName: 'Padaria da Vila',
  category: 'Padaria',
  city: 'Maringá',
  countryCode: 'BR',
  phoneInternational: '+55 44 3222-1234',
  whatsappEnabled: false,
  hasPhoto: false,
  status: 'NOVO',
  // Meio-dia UTC: o dia é 05/12 em qualquer fuso do Brasil ou da Europa.
  statusSince: '2026-12-05T12:00:00Z',
  updatedAt: '2026-11-27T10:00:00Z',
}

function page(items: ClientSummary[]) {
  return { items, page: 0, size: 20, totalItems: items.length, totalPages: 1 }
}

describe('ClientsPage', () => {
  beforeEach(() => {
    vi.mocked(listClients).mockReset().mockResolvedValue(page([PADARIA]))
  })

  it('lista os clientes com status e aviso de sem WhatsApp', async () => {
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')

    expect(await screen.findByRole('link', { name: 'Padaria da Vila' })).toHaveAttribute('href', '/clientes/c1')
    const row = screen.getByRole('row', { name: /Padaria da Vila/ })
    expect(within(row).getByText('Novo')).toBeInTheDocument()
    expect(within(row).getByText('sem WhatsApp')).toBeInTheDocument()
    expect(screen.getByText('1 cliente')).toBeInTheDocument()
  })

  it('a busca vai para a API (com debounce) e volta para a página 1', async () => {
    const user = userEvent.setup()
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')
    await screen.findByText('Padaria da Vila')

    await user.type(screen.getByLabelText('Buscar clientes'), 'vila')

    await waitFor(() =>
      expect(listClients).toHaveBeenLastCalledWith({ q: 'vila', status: '', since: undefined, until: undefined, page: 0 }),
    )
  })

  it('lista vazia sem filtro convida a cadastrar', async () => {
    vi.mocked(listClients).mockResolvedValue(page([]))
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')

    expect(await screen.findByRole('link', { name: 'Cadastrar o primeiro' })).toHaveAttribute('href', '/clientes/novo')
  })

  it('mostra a data e a hora do status atual', async () => {
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')

    const row = await screen.findByRole('row', { name: /Padaria da Vila/ })
    expect(screen.getByRole('columnheader', { name: 'Data do status' })).toBeInTheDocument()
    expect(within(row).getByText(/05\/12\/2026/)).toBeInTheDocument()
  })

  it('filtra pela data do status, de e até com hora; o "até" inclui o minuto escolhido', async () => {
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')
    await screen.findByText('Padaria da Vila')
    const dates = within(screen.getByRole('group', { name: 'Data do status' }))

    fireEvent.change(dates.getByLabelText('De'), { target: { value: '2026-12-04T08:00' } })
    fireEvent.change(dates.getByLabelText('Até'), { target: { value: '2026-12-05T18:30' } })

    await waitFor(() =>
      expect(listClients).toHaveBeenLastCalledWith({
        q: '',
        status: '',
        since: new Date('2026-12-04T08:00').toISOString(),
        until: new Date(new Date('2026-12-05T18:30').getTime() + 60_000).toISOString(),
        page: 0,
      }),
    )

    fireEvent.click(dates.getByRole('button', { name: 'Limpar datas' }))
    await waitFor(() =>
      expect(listClients).toHaveBeenLastCalledWith({ q: '', status: '', since: undefined, until: undefined, page: 0 }),
    )
  })

  it('início depois do fim avisa e não consulta', async () => {
    renderRoutes([{ path: '/clientes', element: <ClientsPage /> }], '/clientes')
    await screen.findByText('Padaria da Vila')
    const dates = within(screen.getByRole('group', { name: 'Data do status' }))

    fireEvent.change(dates.getByLabelText('De'), { target: { value: '2026-12-05T10:00' } })
    fireEvent.change(dates.getByLabelText('Até'), { target: { value: '2026-12-04T10:00' } })

    expect(await screen.findByRole('alert')).toHaveTextContent('A data inicial precisa ser antes da final.')
    expect(listClients).not.toHaveBeenCalledWith(
      expect.objectContaining({ until: new Date(new Date('2026-12-04T10:00').getTime() + 60_000).toISOString() }),
    )
  })
})
