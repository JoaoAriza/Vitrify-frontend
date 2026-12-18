import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SenderSettingsForm } from './SenderSettingsForm'
import { updateSettings, type Settings } from '../api/settings'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/settings', () => ({ updateSettings: vi.fn() }))

const SETTINGS: Settings = {
  senderName: 'João',
  senderCompany: null,
  signature: null,
  dailySendCap: 20,
  minSendIntervalMinutes: 3,
  hourlySendCap: 5,
  hardDailyCap: 50,
  ownerTimeZone: 'America/Sao_Paulo',
  clientWindow: { days: ['MON', 'TUE', 'WED', 'THU', 'FRI'], slots: [{ start: '09:00', end: '11:30' }] },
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
  return renderRoutes([{ path: '/', element: <SenderSettingsForm settings={SETTINGS} /> }], '/')
}

describe('SenderSettingsForm', () => {
  beforeEach(() => {
    vi.mocked(updateSettings).mockReset().mockImplementation(async (input) => ({ ...SETTINGS, ...input }))
  })

  it('não passa do teto fixo de 50', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.clear(screen.getByLabelText('Primeiros contatos por dia'))
    await user.type(screen.getByLabelText('Primeiros contatos por dia'), '51')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText(/No máximo 50 por dia/)).toBeInTheDocument()
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('salva remetente e limites como números', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.type(screen.getByLabelText('Minha empresa'), 'Vitrify Sites')
    await user.clear(screen.getByLabelText('Primeiros contatos por dia'))
    await user.type(screen.getByLabelText('Primeiros contatos por dia'), '30')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Configurações salvas.')).toBeInTheDocument()
    expect(updateSettings).toHaveBeenCalledWith({
      senderName: 'João',
      senderCompany: 'Vitrify Sites',
      dailySendCap: 30,
      minSendIntervalMinutes: 3,
      hourlySendCap: 5,
      noResponseDays: 7,
      signature: null,
      firstContactMode: 'IMAGEM',
    })
  })

  it('limite por hora: aceita 0 (sem limite) e recusa acima do teto', async () => {
    const user = userEvent.setup()
    renderForm()

    const field = screen.getByLabelText('Primeiros contatos por hora')
    expect(field).toHaveValue(5)
    expect(field).toHaveAccessibleDescription(/60 minutos seguidos/)
    await user.clear(field)
    await user.type(field, '51')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('No máximo 50 por hora.')).toBeInTheDocument()
    expect(updateSettings).not.toHaveBeenCalled()

    await user.clear(field)
    await user.type(field, '0')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Configurações salvas.')).toBeInTheDocument()
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ hourlySendCap: 0 }))
  })

  it('troca o primeiro contato para só texto e explica o que muda', async () => {
    const user = userEvent.setup()
    renderForm()

    const field = screen.getByLabelText('Primeiro contato')
    expect(field).toHaveValue('IMAGEM')
    await user.selectOptions(field, 'Só texto, pedindo para mandar o vídeo')
    expect(field).toHaveAccessibleDescription(/Uma mensagem só, sem imagem/)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Configurações salvas.')).toBeInTheDocument()
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ firstContactMode: 'TEXTO' }))
    expect(field).toHaveValue('TEXTO')
  })

  it('troca o primeiro contato para texto + vídeo e explica que a Fila gera os vídeos', async () => {
    const user = userEvent.setup()
    renderForm()

    const field = screen.getByLabelText('Primeiro contato')
    await user.selectOptions(field, 'Texto + vídeo do site')
    expect(field).toHaveAccessibleDescription(/A Fila gera o vídeo de cada um que entra nela/)
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Configurações salvas.')).toBeInTheDocument()
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ firstContactMode: 'VIDEO' }))
    expect(field).toHaveValue('VIDEO')
  })
})
