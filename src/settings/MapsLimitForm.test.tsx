import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MapsLimitForm } from './MapsLimitForm'
import { updateMapsLimits, type Settings } from '../api/settings'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/settings', () => ({ updateMapsLimits: vi.fn() }))

const SETTINGS = {
  mapsMonthlyLimitEnterprise: 900,
  mapsHardLimit: 900,
  mapsMonthlyLimitEssentials: 9000,
  geocodingHardLimit: 9000,
  mapsMonthlyLimitDetails: 900,
  detailsHardLimit: 900,
  webSearchMonthlyLimit: 900,
  webSearchHardLimit: 900,
  exaMonthlyLimit: 2000,
  exaHardLimit: 2000,
} as Settings

function renderForm() {
  return renderRoutes([{ path: '/', element: <MapsLimitForm settings={SETTINGS} /> }], '/')
}

describe('MapsLimitForm', () => {
  beforeEach(() => {
    vi.mocked(updateMapsLimits)
      .mockReset()
      .mockImplementation(async (limits) => ({ ...SETTINGS, ...limits }))
  })

  it('salva os limites (busca, Geocoding, detalhes e verificação na web)', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Requisições de busca por mês'))
    await user.type(screen.getByLabelText('Requisições de busca por mês'), '500')
    await user.clear(screen.getByLabelText('Consultas de Geocoding por mês'))
    await user.type(screen.getByLabelText('Consultas de Geocoding por mês'), '100')
    await user.clear(screen.getByLabelText('Consultas de detalhes por mês'))
    await user.type(screen.getByLabelText('Consultas de detalhes por mês'), '0')
    await user.click(screen.getByRole('button', { name: 'Salvar limites' }))

    expect(await screen.findByText('Limites salvos.')).toBeInTheDocument()
    expect(vi.mocked(updateMapsLimits).mock.calls[0][0]).toEqual({
      mapsMonthlyLimitEnterprise: 500,
      mapsMonthlyLimitEssentials: 100,
      mapsMonthlyLimitDetails: 0,
      webSearchMonthlyLimit: 900,
      exaMonthlyLimit: 2000,
    })
  })

  it('a Exa, reserva da Tavily, tem o seu limite e o seu teto do .env', async () => {
    const user = userEvent.setup()
    renderForm()

    const exa = screen.getByLabelText('Verificações pela Exa (reserva) por mês')
    expect(exa).toHaveAttribute('max', '2000')
    expect(screen.getByText(/O teto daqui é 2\.000 \(EXA_MONTHLY_LIMIT no \.env\)/)).toBeInTheDocument()
    await user.clear(exa)
    await user.type(exa, '0')
    await user.click(screen.getByRole('button', { name: 'Salvar limites' }))

    expect(await screen.findByText('Limites salvos.')).toBeInTheDocument()
    expect(vi.mocked(updateMapsLimits).mock.calls[0][0]).toMatchObject({
      webSearchMonthlyLimit: 900,
      exaMonthlyLimit: 0,
    })
  })

  it('campo vazio não vira zero (que desligaria a consulta)', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Consultas de detalhes por mês'))
    await user.click(screen.getByRole('button', { name: 'Salvar limites' }))

    expect(await screen.findByText('Informe o limite (0 desliga).')).toBeInTheDocument()
    expect(updateMapsLimits).not.toHaveBeenCalled()
  })

  it('mostra o erro no campo que passou do teto do .env', async () => {
    vi.mocked(updateMapsLimits).mockRejectedValue(
      httpError(400, {
        detail: 'Verifique os campos destacados.',
        errors: { mapsMonthlyLimitEssentials: 'Entre 0 e 9000 (o teto vem de MAPS_MONTHLY_LIMIT_ESSENTIALS no .env).' },
      }),
    )
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Consultas de Geocoding por mês'))
    await user.type(screen.getByLabelText('Consultas de Geocoding por mês'), '9001')
    await user.click(screen.getByRole('button', { name: 'Salvar limites' }))

    expect(await screen.findByText(/^Entre 0 e 9000/)).toBeInTheDocument()
    expect(screen.getByLabelText('Consultas de Geocoding por mês')).toHaveAttribute('aria-invalid', 'true')
  })
})
