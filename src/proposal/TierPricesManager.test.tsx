import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TierPricesManager } from './TierPricesManager'
import { fetchTierPrices, fetchTiers, saveTierPrices, type CountryPrices } from '../api/proposals'
import { fetchCountries, type Country } from '../api/reference'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/proposals', () => ({ fetchTiers: vi.fn(), fetchTierPrices: vi.fn(), saveTierPrices: vi.fn() }))
vi.mock('../api/reference', () => ({ fetchCountries: vi.fn() }))

const BRAZIL: CountryPrices = {
  countryCode: 'BR',
  countryName: 'Brasil',
  currency: 'BRL',
  prices: [{ tier: 1, setupMin: 497, setupMax: 797, monthlyMin: 69, monthlyMax: 99 }],
}

const field = (tier: number, name: string) => screen.getByLabelText(`Nível ${tier}: ${name}`)

describe('TierPricesManager', () => {
  beforeEach(() => {
    vi.mocked(fetchTiers)
      .mockReset()
      .mockResolvedValue(
        [1, 2, 3, 4, 5].map((number) => ({ number, name: `Pacote ${number}`, items: [], trigger: '', infraCost: 'R$ 0' })),
      )
    vi.mocked(fetchTierPrices).mockReset().mockResolvedValue([BRAZIL])
    vi.mocked(saveTierPrices).mockReset().mockResolvedValue(BRAZIL)
    vi.mocked(fetchCountries)
      .mockReset()
      .mockResolvedValue([
        { code: 'BR', name: 'Brasil', currency: 'BRL' },
        { code: 'ES', name: 'Espanha', currency: 'EUR' },
      ] as Country[])
  })

  it('calcula os níveis 2 a 5 pelo nível 1 com os multiplicadores da planilha e salva', async () => {
    const user = userEvent.setup()
    renderRoutes([{ path: '/', element: <TierPricesManager /> }], '/')

    expect(await screen.findByLabelText('Moeda')).toHaveValue('BRL')
    expect(field(1, 'criação, mínimo')).toHaveValue(497)
    expect(field(3, 'criação, mínimo')).toHaveValue(null)
    await user.click(screen.getByRole('button', { name: 'Calcular os níveis 2 a 5 pelo nível 1' }))

    // Os mesmos números da linha do Brasil na planilha.
    expect(field(3, 'criação, mínimo')).toHaveValue(1590)
    expect(field(3, 'criação, máximo')).toHaveValue(2550)
    expect(field(3, 'mensalidade, mínimo')).toHaveValue(152)
    expect(field(5, 'mensalidade, máximo')).toHaveValue(446)
    await user.click(screen.getByRole('button', { name: 'Salvar preços' }))

    expect(await screen.findByText('Preços salvos.')).toBeInTheDocument()
    const [code, input] = vi.mocked(saveTierPrices).mock.calls[0]
    expect(code).toBe('BR')
    expect(input.currency).toBe('BRL')
    expect(input.prices).toHaveLength(5)
    expect(input.prices[1]).toEqual({ tier: 2, setupMin: 994, setupMax: 1594, monthlyMin: 110, monthlyMax: 158 })
  })

  it('país sem tabela começa vazio na moeda dele e só manda as linhas preenchidas', async () => {
    const user = userEvent.setup()
    renderRoutes([{ path: '/', element: <TierPricesManager /> }], '/')

    await user.selectOptions(await screen.findByLabelText('País'), 'Espanha')
    expect(screen.getByLabelText('Moeda')).toHaveValue('EUR')
    expect(screen.getByRole('button', { name: /Calcular os níveis/ })).toBeDisabled()
    await user.type(field(1, 'criação, mínimo'), '350')
    await user.type(field(1, 'criação, máximo'), '550')
    await user.type(field(1, 'mensalidade, mínimo'), '39')
    await user.click(screen.getByRole('button', { name: 'Salvar preços' }))

    expect(saveTierPrices).toHaveBeenCalledWith('ES', {
      currency: 'EUR',
      prices: [{ tier: 1, setupMin: 350, setupMax: 550, monthlyMin: 39 }],
    })
  })

  it('mostra o erro na linha do nível', async () => {
    vi.mocked(saveTierPrices).mockRejectedValue(
      httpError(400, { detail: 'Verifique os campos.', errors: { tier1: 'O máximo está menor que o mínimo.' } }),
    )
    renderRoutes([{ path: '/', element: <TierPricesManager /> }], '/')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Salvar preços' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('menor que o mínimo')
    expect(field(1, 'criação, mínimo')).toHaveAttribute('aria-invalid', 'true')
    expect(field(2, 'criação, mínimo')).not.toHaveAttribute('aria-invalid')
  })
})
