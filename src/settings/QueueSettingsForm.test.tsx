import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueueSettingsForm } from './QueueSettingsForm'
import { updateQueueSettings, type Settings } from '../api/settings'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/settings', () => ({ updateQueueSettings: vi.fn() }))

const SETTINGS: Settings = {
  senderName: 'João',
  senderCompany: null,
  signature: null,
  dailySendCap: 20,
  minSendIntervalMinutes: 3,
  hourlySendCap: 5,
  hardDailyCap: 50,
  ownerTimeZone: 'America/Sao_Paulo',
  clientWindow: {
    days: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    slots: [
      { start: '09:00', end: '11:30' },
      { start: '14:00', end: '17:30' },
    ],
  },
  ownerAvailability: {
    timeZone: 'America/Sao_Paulo',
    days: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    slots: [{ start: '08:00', end: '19:00' }],
  },
  queueGenerationTime: '07:00',
  diversityMaxPct: 50,
  brakeRefusalPct: 30,
  brakeBlockCount: 2,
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
  noResponseDays: 7,
  firstContactMode: 'IMAGEM',
}

function renderForm() {
  return renderRoutes([{ path: '/', element: <QueueSettingsForm settings={SETTINGS} /> }], '/')
}

describe('QueueSettingsForm', () => {
  beforeEach(() => {
    vi.mocked(updateQueueSettings).mockReset().mockImplementation(async (input) => ({ ...SETTINGS, ...input }))
  })

  it('manda as janelas, os dias na ordem da semana e os números', async () => {
    const user = userEvent.setup()
    renderForm()

    const clientDays = screen.getByRole('group', { name: 'Dias do cliente' })
    await user.click(clientDays.querySelectorAll('input')[5]) // Sáb
    await user.click(screen.getByRole('button', { name: 'Salvar fila do dia' }))

    expect(await screen.findByText('Fila do dia salva.')).toBeInTheDocument()
    expect(updateQueueSettings).toHaveBeenCalledWith({
      clientWindow: { days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], slots: SETTINGS.clientWindow.slots },
      ownerAvailability: SETTINGS.ownerAvailability,
      queueGenerationTime: '07:00',
      diversityMaxPct: 50,
      brakeRefusalPct: 30,
      brakeBlockCount: 2,
    })
  })

  it('freio: 0 tira as recusas da conta, mas campo vazio não vira 0', async () => {
    const user = userEvent.setup()
    renderForm()
    const pct = screen.getByLabelText('Freio: % de recusas em 7 dias (0 = não contam)')

    await user.clear(pct)
    await user.click(screen.getByRole('button', { name: 'Salvar fila do dia' }))
    expect(updateQueueSettings).toHaveBeenLastCalledWith(expect.objectContaining({ brakeRefusalPct: NaN }))

    await user.clear(pct)
    await user.type(pct, '0')
    await user.click(screen.getByRole('button', { name: 'Salvar fila do dia' }))
    expect(updateQueueSettings).toHaveBeenLastCalledWith(expect.objectContaining({ brakeRefusalPct: 0 }))
  })

  it('mostra o erro de cada campo que o backend recusou', async () => {
    vi.mocked(updateQueueSettings).mockRejectedValue(
      httpError(400, {
        detail: 'Verifique os campos destacados.',
        errors: {
          'clientWindow.slots': 'As faixas não podem se sobrepor.',
          'ownerAvailability.timeZone': 'Fuso inválido (use o nome IANA, ex.: America/Sao_Paulo).',
        },
      }),
    )
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Meu fuso'))
    await user.type(screen.getByLabelText('Meu fuso'), 'Marte/Base')
    await user.click(screen.getByRole('button', { name: 'Salvar fila do dia' }))

    expect(await screen.findByText('As faixas não podem se sobrepor.')).toBeInTheDocument()
    expect(screen.getByText(/Fuso inválido/)).toBeInTheDocument()
    expect(screen.getByLabelText('Meu fuso')).toHaveAttribute('aria-invalid', 'true')
  })

  it('adiciona e remove faixas (no máximo 4)', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getAllByRole('button', { name: '+ Faixa de horário' })[0])
    await user.click(screen.getAllByRole('button', { name: '+ Faixa de horário' })[0])

    expect(screen.getByLabelText('Janela do cliente: início da faixa 4')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '+ Faixa de horário' })).toHaveLength(1) // só a minha sobra
    await user.click(screen.getAllByRole('button', { name: 'Remover' })[0])
    expect(screen.queryByLabelText('Janela do cliente: início da faixa 4')).not.toBeInTheDocument()
  })
})
