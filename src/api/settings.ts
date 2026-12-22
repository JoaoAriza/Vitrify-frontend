import { api } from './client'

/** IMAGEM = texto + imagem (o padrão); TEXTO = só texto, pedindo para mandar o vídeo; VIDEO = texto + vídeo. */
export type FirstContactMode = 'IMAGEM' | 'TEXTO' | 'VIDEO'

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
  /** Primeiros contatos em qualquer janela de 60 minutos (0 = sem limite por hora). */
  hourlySendCap: number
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
  /** % de recusas em 7 dias que liga o freio (0 = recusa não conta). */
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
  /** Limite local de consultas de detalhes por mês (comodidades e nota: 1 por cliente importado). */
  mapsMonthlyLimitDetails: number
  /** Teto do .env (MAPS_MONTHLY_LIMIT_DETAILS). */
  detailsHardLimit: number
  /** Limite local de verificações na web pela Tavily por mês (0 = não usa a Tavily). */
  webSearchMonthlyLimit: number
  /** Teto do .env (WEB_SEARCH_MONTHLY_LIMIT). */
  webSearchHardLimit: number
  /** Limite local da Exa, a reserva da Tavily, por mês (0 = sem reserva). */
  exaMonthlyLimit: number
  /** Teto do .env (EXA_MONTHLY_LIMIT). */
  exaHardLimit: number
  /** Dias sem atualização até o cliente virar "sem resposta". */
  noResponseDays: number
  /** De que jeito sai o primeiro contato (cada envio guarda o seu, para o relatório comparar). */
  firstContactMode: FirstContactMode
}

export type SettingsInput = Pick<
  Settings,
  | 'senderName'
  | 'senderCompany'
  | 'signature'
  | 'dailySendCap'
  | 'minSendIntervalMinutes'
  | 'hourlySendCap'
  | 'noResponseDays'
  | 'firstContactMode'
>

export type QueueSettingsInput = Pick<
  Settings,
  'clientWindow' | 'ownerAvailability' | 'queueGenerationTime' | 'diversityMaxPct' | 'brakeRefusalPct' | 'brakeBlockCount'
>

export type MapsLimits = Pick<
  Settings,
  | 'mapsMonthlyLimitEnterprise'
  | 'mapsMonthlyLimitEssentials'
  | 'mapsMonthlyLimitDetails'
  | 'webSearchMonthlyLimit'
  | 'exaMonthlyLimit'
>

export async function fetchSettings(): Promise<Settings> {
  const { data } = await api.get<Settings>('/api/settings')
  return data
}

export async function updateSettings(input: SettingsInput): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings', input)
  return data
}

export async function updateMapsLimits(limits: MapsLimits): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings/maps', limits)
  return data
}

export async function updateQueueSettings(input: QueueSettingsInput): Promise<Settings> {
  const { data } = await api.put<Settings>('/api/settings/queue', input)
  return data
}
