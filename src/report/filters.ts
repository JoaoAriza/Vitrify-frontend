import type { TemplateCode } from '../api/clients'
import type { ReportFilters } from '../api/reports'

export type Preset = '7' | '30' | '90' | 'mes' | 'tudo' | 'personalizado'

export const PRESETS: { value: Preset; label: string }[] = [
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 90 dias' },
  { value: 'mes', label: 'Este mês' },
  { value: 'tudo', label: 'Tudo' },
  { value: 'personalizado', label: 'Personalizado' },
]

export const DEFAULT_PRESET: Preset = '30'

function iso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Datas do preset no relógio local (o mesmo fuso do dono, num app só de localhost). */
export function presetRange(preset: Preset, today: Date = new Date()): { from: string | null; to: string | null } {
  switch (preset) {
    case '7':
    case '30':
    case '90': {
      const from = new Date(today)
      from.setDate(from.getDate() - (Number(preset) - 1))
      return { from: iso(from), to: iso(today) }
    }
    case 'mes':
      return { from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to: iso(today) }
    case 'tudo':
    case 'personalizado':
      return { from: null, to: null }
  }
}

/** Os filtros saem da URL (?periodo=30&country=BR…): o link reabre a mesma visão. */
export function filtersFromParams(params: URLSearchParams, today: Date = new Date()): ReportFilters & { preset: Preset } {
  const preset = (PRESETS.find((p) => p.value === params.get('periodo'))?.value ?? DEFAULT_PRESET) as Preset
  const range =
    preset === 'personalizado'
      ? { from: params.get('from') || null, to: params.get('to') || null }
      : presetRange(preset, today)
  return {
    preset,
    ...range,
    country: params.get('country') || null,
    city: params.get('city') || null,
    category: params.get('category') || null,
    template: (params.get('template') as TemplateCode | null) || null,
    searchId: params.get('searchId') || null,
  }
}
