import { api } from './client'
import type { TemplateCode } from './clients'

/** Filtros globais (HANDOFF §4.7): período no meu fuso, país, cidade, categoria, modelo, busca. */
export interface ReportFilters {
  from: string | null
  to: string | null
  country: string | null
  city: string | null
  category: string | null
  template: TemplateCode | null
  searchId: string | null
}

export interface Money {
  currency: string
  total: number
}

/** Coorte = clientes com o primeiro contato no período; volumes = o que aconteceu no período. */
export interface ReportSummary {
  searches: number
  leadsFound: number
  registered: number
  showcasesGenerated: number
  sent: number
  responded: number
  responseRate: number | null
  accepted: number
  acceptRate: number | null
  closed: number
  closeRate: number | null
  refused: number
  dealValue: Money[]
  /** Mensalidades combinadas hoje, por moeda. */
  monthlyValue: Money[]
  avgHoursToResponse: number | null
  avgDaysToClose: number | null
}

export interface FunnelStep {
  key: string
  label: string
  count: number
}

/** message = de que jeito saiu o primeiro contato: "IMAGEM", "TEXTO" ou "VIDEO". */
export type Dimension = 'country' | 'city' | 'category' | 'template' | 'message'

export interface DimensionRow {
  key: string
  sent: number
  responded: number
  accepted: number
  closed: number
  refused: number
  responseRate: number | null
  acceptRate: number | null
  closeRate: number | null
}

export interface CountRow {
  key: string
  count: number
}

export interface TimePoint {
  period: string
  sent: number
  accepted: number
}

export interface TimingRow {
  key: string
  sent: number
  responded: number
  responseRate: number | null
}

export interface SendTiming {
  byWeekday: TimingRow[]
  byHour: TimingRow[]
}

export interface UsageMonth {
  month: string
  sku: string
  requests: number
  freeTier: number
  estimatedCostUsd: number
}

export interface QueueDay {
  date: string
  selected: number
  sent: number
  skipped: number
  postponed: number
  cap: number
  brakeActive: boolean
}

export interface QueueReport {
  from: string
  to: string
  days: QueueDay[]
  brakeDays: number
  avgMinutesReleaseToSend: number | null
}

export type CsvType = 'clientes' | 'envios' | 'resultados'

/** Só os filtros preenchidos vão na URL. */
export function filterParams(filters: ReportFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== null && value !== ''),
  ) as Record<string, string>
}

async function get<T>(path: string, filters: ReportFilters, extra: Record<string, string> = {}): Promise<T> {
  const { data } = await api.get<T>(`/api/reports/${path}`, { params: { ...filterParams(filters), ...extra } })
  return data
}

export const fetchSummary = (f: ReportFilters) => get<ReportSummary>('summary', f)
export const fetchFunnel = (f: ReportFilters) => get<FunnelStep[]>('funnel', f)
export const fetchByDimension = (f: ReportFilters, dim: Dimension) => get<DimensionRow[]>('by-dimension', f, { dim })
export const fetchRefusalReasons = (f: ReportFilters) => get<CountRow[]>('refusal-reasons', f)
export const fetchTimeseries = (f: ReportFilters, granularity: 'week' | 'month') =>
  get<TimePoint[]>('timeseries', f, { granularity })
export const fetchSendTiming = (f: ReportFilters) => get<SendTiming>('send-timing', f)
export const fetchQueueReport = (f: ReportFilters) => get<QueueReport>('queue', f)

export async function fetchMapsUsage(months = 12): Promise<UsageMonth[]> {
  const { data } = await api.get<UsageMonth[]>('/api/reports/maps-usage', { params: { months } })
  return data
}

/** Link direto (o navegador baixa com a sessão; nunca resultado bruto de busca). */
export function csvUrl(type: CsvType): string {
  return `/api/reports/export.csv?type=${type}`
}
