import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MapsLimitForm } from './MapsLimitForm'
import { updateMapsLimit, type Settings } from '../api/settings'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/settings', () => ({ updateMapsLimit: vi.fn() }))

const SETTINGS = {
  mapsMonthlyLimitEnterprise: 900,
  mapsHardLimit: 900,
  mapsMonthlyLimitEssentials: 9000,
  geocodingHardLimit: 9000,
} as Settings

function renderForm() {
  return renderRoutes([{ path: '/', element: <MapsLimitForm settings={SETTINGS} /> }], '/')
}

describe('MapsLimitForm', () => {
  beforeEach(() => {
    vi.mocked(updateMapsLimit)
      .mockReset()
      .mockImplementation(async (limit, geocoding) => ({
        ...SETTINGS,
        mapsMonthlyLimitEnterprise: limit,
        mapsMonthlyLimitEssentials: geocoding,
      }))
  })

  it('salva os dois limites (busca e Geocoding)', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Requisições de busca por mês'))
    await user.type(screen.getByLabelText('Requisições de busca por mês'), '500')
    await user.clear(screen.getByLabelText('Consultas de Geocoding por mês'))
    await user.type(screen.getByLabelText('Consultas de Geocoding por mês'), '100')
    await user.click(screen.getByRole('button', { name: 'Salvar limites' }))

    expect(await screen.findByText('Limites salvos.')).toBeInTheDocument()
    expect(updateMapsLimit).toHaveBeenCalledWith(500, 100)
  })

  it('mostra o erro no campo que passou do teto do .env', async () => {
    vi.mocked(updateMapsLimit).mockRejectedValue(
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
