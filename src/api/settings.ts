import { api } from './client'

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
}

export type SettingsInput = Pick<
  Settings,
  'senderName' | 'senderCompany' | 'signature' | 'dailySendCap' | 'minSendIntervalMinutes'
>

export async function fetchSettings(): Promise<Settings> {
  const { data } = await api.get<Settings>('/api/settings')
  return data
}

export async function updateSettings(input: SettingsInput): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings', input)
  return data
}
