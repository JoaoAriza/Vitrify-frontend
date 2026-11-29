import { api } from './client'

/** Dias como no backend: MON…SUN. */
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'

/** Faixa "HH:mm"–"HH:mm". */
export interface Slot {
  start: string
  end: string
}

export interface ClientWindow {
  days: Weekday[]
  slots: Slot[]
}

export interface OwnerAvailability extends ClientWindow {
  timeZone: string
}

export interface Settings {
  senderName: string | null
  senderCompany: string | null
  signature: string | null
  dailySendCap: number
  minSendIntervalMinutes: number
  /** Teto fixo no código (o campo não passa disso). */
  hardDailyCap: number
  /** Define o "hoje" do limite diário. */
  ownerTimeZone: string
  /** Fila do dia: janela do cliente (no fuso dele). */
  clientWindow: ClientWindow
  /** Fila do dia: minha disponibilidade (no meu fuso). */
  ownerAvailability: OwnerAvailability
  /** "HH:mm" no meu fuso. */
  queueGenerationTime: string
  diversityMaxPct: number
  brakeRefusalPct: number
  brakeBlockCount: number
  /** Limite local de requisições de busca no Google por mês. */
  mapsMonthlyLimitEnterprise: number
  /** Teto do .env (MAPS_MONTHLY_LIMIT_ENTERPRISE): o limite não passa disso. */
  mapsHardLimit: number
  /** Limite local de consultas de Geocoding por mês (cobertura total da cidade). */
  mapsMonthlyLimitEssentials: number
  /** Teto do .env (MAPS_MONTHLY_LIMIT_ESSENTIALS). */
  geocodingHardLimit: number
  /** Dias sem atualização até o cliente virar "sem resposta". */
  noResponseDays: number
}

export type SettingsInput = Pick<
  Settings,
  'senderName' | 'senderCompany' | 'signature' | 'dailySendCap' | 'minSendIntervalMinutes' | 'noResponseDays'
>

export type QueueSettingsInput = Pick<
  Settings,
  'clientWindow' | 'ownerAvailability' | 'queueGenerationTime' | 'diversityMaxPct' | 'brakeRefusalPct' | 'brakeBlockCount'
>

export async function fetchSettings(): Promise<Settings> {
  const { data } = await api.get<Settings>('/api/settings')
  return data
}

export async function updateSettings(input: SettingsInput): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings', input)
  return data
}

export async function updateMapsLimit(
  mapsMonthlyLimitEnterprise: number,
  mapsMonthlyLimitEssentials: number,
): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings/maps', { mapsMonthlyLimitEnterprise, mapsMonthlyLimitEssentials })
  return data
}

export async function updateQueueSettings(input: QueueSettingsInput): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings/queue', input)
  return data
}
