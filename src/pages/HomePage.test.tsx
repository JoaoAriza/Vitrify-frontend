import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'
import { fetchHealth } from '../api/health'

vi.mock('../api/health', () => ({ fetchHealth: vi.fn() }))

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.mocked(fetchHealth).mockReset()
  })

  it('mostra online quando o health responde UP', async () => {
    vi.mocked(fetchHealth).mockResolvedValue('UP')
    renderHome()
    expect(await screen.findByText('online')).toBeInTheDocument()
  })

  it('mostra o status quando o backend responde, mas não está UP', async () => {
    vi.mocked(fetchHealth).mockResolvedValue('DOWN')
    renderHome()
    expect(await screen.findByText('com problema (DOWN)')).toBeInTheDocument()
  })

  it('mostra fora do ar quando a chamada falha', async () => {
    vi.mocked(fetchHealth).mockRejectedValue(new Error('ECONNREFUSED'))
    renderHome()
    expect(await screen.findByText('fora do ar')).toBeInTheDocument()
  })
})
