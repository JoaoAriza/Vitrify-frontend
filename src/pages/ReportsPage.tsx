import { useState, type KeyboardEvent } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import {
  csvUrl,
  fetchByDimension,
  fetchFunnel,
  fetchMapsUsage,
  fetchQueueReport,
  fetchRefusalReasons,
  fetchSendTiming,
  fetchSummary,
  fetchTimeseries,
  type Dimension,
  type ReportFilters,
  type ReportSummary,
} from '../api/reports'
import { listSearches } from '../api/searches'
import { TEMPLATES } from '../clients/constants'
import { REFUSAL_LABELS } from '../outcome/labels'
import { Columns, HorizontalBars, Lines, StackedColumns, TableView, type Series } from '../report/charts'
import { filtersFromParams, PRESETS, type Preset } from '../report/filters'
import forms from '../styles/forms.module.css'
import styles from '../report/Report.module.css'

const NUMBER = (v: number) => v.toLocaleString('pt-BR')
const PCT = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const DAY_MONTH = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const WEEKDAYS: Record<string, string> = { MON: 'Seg', TUE: 'Ter', WED: 'Qua', THU: 'Qui', FRI: 'Sex', SAT: 'Sáb', SUN: 'Dom' }
const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'template', label: 'Modelo' },
  { value: 'country', label: 'País' },
  { value: 'city', label: 'Cidade' },
  { value: 'category', label: 'Categoria' },
  { value: 'message', label: 'Mensagem' },
]
const FIRST_CONTACT: Record<string, string> = { TEXTO: 'Só texto', IMAGEM: 'Texto + imagem', VIDEO: 'Texto + vídeo' }

function day(iso: string): string {
  return DAY_MONTH.format(new Date(`${iso}T00:00:00Z`))
}

/** "2026-12" ou "2026-12-01" → "dez/26". */
function monthLabel(iso: string): string {
  const date = new Date(iso.length === 7 ? `${iso}-15T00:00:00Z` : `${iso}T00:00:00Z`)
  return `${MONTH.format(date).replace('.', '')}/${String(date.getUTCFullYear()).slice(2)}`
}

function money(m: { currency: string; total: number }): string {
  try {
    return m.total.toLocaleString('pt-BR', { style: 'currency', currency: m.currency })
  } catch {
    return `${m.currency} ${m.total.toLocaleString('pt-BR')}`
  }
}

/**
 * Relatórios (HANDOFF §4.7): filtros numa linha (valem para tudo), KPIs, funil, aceite por
 * dimensão, série temporal, motivos de recusa, quando abordar, Fila do dia, uso do Google e
 * export CSV. Taxas = coorte de quem recebeu o primeiro contato no período.
 */
export function ReportsPage() {
  const [params, setParams] = useSearchParams()
  const { preset, ...filters } = filtersFromParams(params)
  const [dimension, setDimension] = useState<Dimension>('template')
  const [granularity, setGranularity] = useState<'week' | 'month'>('week')

  const key = (name: string, ...extra: unknown[]) => ['reports', name, filters, ...extra]
  const common = { placeholderData: keepPreviousData }
  const summary = useQuery({ queryKey: key('summary'), queryFn: () => fetchSummary(filters), ...common })
  const funnel = useQuery({ queryKey: key('funnel'), queryFn: () => fetchFunnel(filters), ...common })
  const byDimension = useQuery({
    queryKey: key('dimension', dimension),
    queryFn: () => fetchByDimension(filters, dimension),
    ...common,
  })
  const refusals = useQuery({ queryKey: key('refusals'), queryFn: () => fetchRefusalReasons(filters), ...common })
  const series = useQuery({
    queryKey: key('timeseries', granularity),
    queryFn: () => fetchTimeseries(filters, granularity),
    ...common,
  })
  const timing = useQuery({ queryKey: key('timing'), queryFn: () => fetchSendTiming(filters), ...common })
  const queue = useQuery({ queryKey: key('queue'), queryFn: () => fetchQueueReport(filters), ...common })
  const usage = useQuery({ queryKey: ['reports', 'maps-usage'], queryFn: () => fetchMapsUsage(12) })
  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const searches = useQuery({ queryKey: ['searches'], queryFn: listSearches })

  const countryName = (code: string) => countries.data?.find((c) => c.code === code)?.name ?? code
  const templateName = (code: string) => TEMPLATES.find((t) => t.code === code)?.label ?? code
  const dimensionName = (value: string) => {
    if (dimension === 'country') return countryName(value)
    if (dimension === 'template') return templateName(value)
    return dimension === 'message' ? (FIRST_CONTACT[value] ?? value) : value
  }
  // O aceite não compara os dois jeitos: com a imagem ele aceita o que viu; só com texto, aceita ver.
  const byResponse = dimension === 'message'

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }
  const textFilter = (name: keyof ReportFilters) => ({
    key: `${name}-${filters[name] ?? ''}`,
    defaultValue: filters[name] ?? '',
    onBlur: (e: { currentTarget: HTMLInputElement }) => update({ [name]: e.currentTarget.value.trim() || null }),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') update({ [name]: e.currentTarget.value.trim() || null })
    },
  })

  const error = [summary, funnel, byDimension, refusals, series, timing, queue].find((q) => q.isError)?.error
  const fetching = summary.isFetching || funnel.isFetching

  return (
    <section className={`${styles.page} ${styles.viz}`}>
      <h1 className={styles.title}>Relatórios</h1>

      <div className={styles.filters} role="search" aria-label="Filtros dos relatórios">
        <label>
          Período
          <select
            className={forms.input}
            value={preset}
            onChange={(e) => update({ periodo: e.target.value, from: null, to: null })}
          >
            {PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {preset === ('personalizado' as Preset) && (
          <>
            <label>
              De
              <input type="date" className={forms.input} value={filters.from ?? ''} onChange={(e) => update({ from: e.target.value })} />
            </label>
            <label>
              Até
              <input type="date" className={forms.input} value={filters.to ?? ''} onChange={(e) => update({ to: e.target.value })} />
            </label>
          </>
        )}
        <label>
          País
          <select className={forms.input} value={filters.country ?? ''} onChange={(e) => update({ country: e.target.value })}>
            <option value="">Todos</option>
            {(countries.data ?? []).map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cidade
          <input className={forms.input} placeholder="Todas" {...textFilter('city')} />
        </label>
        <label>
          Categoria
          <input className={forms.input} placeholder="Todas" {...textFilter('category')} />
        </label>
        <label>
          Modelo
          <select className={forms.input} value={filters.template ?? ''} onChange={(e) => update({ template: e.target.value })}>
            <option value="">Todos</option>
            {TEMPLATES.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Busca
          <select className={forms.input} value={filters.searchId ?? ''} onChange={(e) => update({ searchId: e.target.value })}>
            <option value="">Todas</option>
            {(searches.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.textQuery}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={forms.linkButton} onClick={() => setParams(new URLSearchParams(), { replace: true })}>
          Limpar filtros
        </button>
      </div>

      {error !== undefined && (
        <p className={forms.alert} role="alert">
          {toProblem(error).detail}
        </p>
      )}

      <div className={fetching ? styles.refetching : undefined}>
        {summary.data && <Tiles summary={summary.data} />}
      </div>

      <div className={`${styles.grid} ${fetching ? styles.refetching : ''}`}>
        <Card title="Funil" hint="Encontrados e cadastrados no período; daí em diante, quem recebeu o primeiro contato.">
          {funnel.data && (
            <>
              <HorizontalBars data={funnel.data} category="label" value="count" label="Clientes" />
              <TableView head={['Etapa', 'Clientes']} rows={funnel.data.map((s) => [s.label, NUMBER(s.count)])} />
            </>
          )}
        </Card>

        <Card
          title={byResponse ? 'Resposta por tipo de mensagem' : 'Aceite da amostra por dimensão'}
          hint={
            byResponse
              ? 'Dos que receberam o primeiro contato, % que respondeu. Com poucos envios, a diferença pode ser acaso.'
              : 'Dos que receberam o primeiro contato, % que aceitou.'
          }
          action={
            <div className={styles.toggle} role="group" aria-label="Dimensão">
              {DIMENSIONS.map((d) => (
                <button key={d.value} type="button" aria-pressed={dimension === d.value} onClick={() => setDimension(d.value)}>
                  {d.label}
                </button>
              ))}
            </div>
          }
        >
          {byDimension.data && byDimension.data.length === 0 && <p className={styles.empty}>Sem primeiro contato no período.</p>}
          {byDimension.data && byDimension.data.length > 0 && (
            <>
              <HorizontalBars
                data={byDimension.data.map((r) => ({
                  ...r,
                  name: dimensionName(r.key),
                }))}
                category="name"
                value={byResponse ? 'responseRate' : 'acceptRate'}
                label={byResponse ? 'Resposta' : 'Aceite'}
                format={PCT}
              />
              <TableView
                head={['', 'Enviados', 'Responderam', 'Aceitaram', 'Fecharam', 'Recusaram', byResponse ? 'Resposta' : 'Aceite']}
                rows={byDimension.data.map((r) => {
                  const rate = byResponse ? r.responseRate : r.acceptRate
                  return [
                    dimensionName(r.key),
                    r.sent,
                    r.responded,
                    r.accepted,
                    r.closed,
                    r.refused,
                    rate === null ? '—' : PCT(rate),
                  ]
                })}
              />
            </>
          )}
        </Card>

        <Card
          wide
          title="Enviados × aceitos"
          hint="Primeiros contatos pela data do envio; aceites pela data do aceite."
          action={
            <div className={styles.toggle} role="group" aria-label="Agrupar por">
              <button type="button" aria-pressed={granularity === 'week'} onClick={() => setGranularity('week')}>
                Semana
              </button>
              <button type="button" aria-pressed={granularity === 'month'} onClick={() => setGranularity('month')}>
                Mês
              </button>
            </div>
          }
        >
          {series.data && series.data.length === 0 && <p className={styles.empty}>Nada enviado no período.</p>}
          {series.data && series.data.length > 0 && (
            <>
              <Lines
                data={series.data}
                x="period"
                formatX={granularity === 'week' ? (v) => `sem. ${day(v)}` : monthLabel}
                series={
                  [
                    { key: 'sent', label: 'Primeiro contato', color: 'var(--series-1)' },
                    { key: 'accepted', label: 'Aceitaram a amostra', color: 'var(--series-2)' },
                  ] satisfies Series[]
                }
              />
              <TableView
                head={[granularity === 'week' ? 'Semana de' : 'Mês', 'Primeiro contato', 'Aceitaram']}
                rows={series.data.map((p) => [granularity === 'week' ? day(p.period) : monthLabel(p.period), p.sent, p.accepted])}
              />
            </>
          )}
        </Card>

        <Card title="Motivos de recusa" hint="Dos que recusaram (o último resultado de cada um).">
          {refusals.data && refusals.data.length === 0 && <p className={styles.empty}>Nenhuma recusa no período.</p>}
          {refusals.data && refusals.data.length > 0 && (
            <>
              <HorizontalBars
                data={refusals.data.map((r) => ({ ...r, name: REFUSAL_LABELS[r.key as keyof typeof REFUSAL_LABELS] ?? r.key }))}
                category="name"
                value="count"
                label="Recusas"
              />
              <TableView
                head={['Motivo', 'Recusas']}
                rows={refusals.data.map((r) => [REFUSAL_LABELS[r.key as keyof typeof REFUSAL_LABELS] ?? r.key, r.count])}
              />
            </>
          )}
        </Card>

        <Card title="Quando abordar" hint="Taxa de resposta pelo dia e pela hora do primeiro contato (seu horário).">
          {timing.data && (
            <>
              <p className={styles.chartCaption}>Por dia da semana</p>
              <Columns
                data={timing.data.byWeekday.map((r) => ({ ...r, name: WEEKDAYS[r.key] ?? r.key }))}
                x="name"
                value="responseRate"
                label="Resposta"
                format={PCT}
                height={180}
              />
              <p className={styles.chartCaption}>Por hora do envio</p>
              <Columns
                data={timing.data.byHour.filter((r) => r.sent > 0)}
                x="key"
                value="responseRate"
                label="Resposta"
                format={PCT}
                formatX={(h) => `${h}h`}
                height={180}
              />
              <TableView
                head={['Quando', 'Enviados', 'Responderam', 'Resposta']}
                rows={[
                  ...timing.data.byWeekday.map((r) => [WEEKDAYS[r.key] ?? r.key, r.sent, r.responded, r.responseRate === null ? '—' : PCT(r.responseRate)]),
                  ...timing.data.byHour
                    .filter((r) => r.sent > 0)
                    .map((r) => [`${r.key}h`, r.sent, r.responded, r.responseRate === null ? '—' : PCT(r.responseRate)]),
                ]}
              />
            </>
          )}
        </Card>

        <Card wide title="Fila do dia" hint={queue.data ? queueHint(queue.data.brakeDays, queue.data.avgMinutesReleaseToSend) : undefined}>
          {queue.data && queue.data.days.length === 0 && <p className={styles.empty}>Nenhuma fila no período.</p>}
          {queue.data && queue.data.days.length > 0 && (
            <>
              <StackedColumns
                data={queue.data.days}
                x="date"
                formatX={day}
                series={[
                  { key: 'sent', label: 'Enviados', color: 'var(--series-1)' },
                  { key: 'skipped', label: 'Pulados', color: 'var(--series-2)' },
                  { key: 'postponed', label: 'Adiados', color: 'var(--series-3)' },
                ]}
              />
              <TableView
                head={['Dia', 'Selecionados', 'Enviados', 'Pulados', 'Adiados', 'Limite', 'Freio']}
                rows={queue.data.days.map((d) => [day(d.date), d.selected, d.sent, d.skipped, d.postponed, d.cap, d.brakeActive ? 'ligado' : '—'])}
              />
            </>
          )}
        </Card>

        <Card wide title="Uso do Google Places" hint="Requisições de busca por mês (Text Search Enterprise) × cota grátis do Google.">
          {usage.data && (
            <>
              <Columns
                data={usage.data}
                x="month"
                value="requests"
                label="Requisições"
                formatX={monthLabel}
                reference={{ y: usage.data[0]?.freeTier ?? 1000, label: 'Cota grátis (1.000)' }}
              />
              <TableView
                head={['Mês', 'Requisições', 'Custo estimado']}
                rows={usage.data.map((m) => [
                  monthLabel(m.month),
                  NUMBER(m.requests),
                  m.estimatedCostUsd.toLocaleString('en-US', { style: 'currency', currency: 'USD' }),
                ])}
              />
            </>
          )}
        </Card>

        <Card wide title="Exportar meus dados (CSV)" hint="Para o Excel: “;” como separador, vírgula decimal. Nunca inclui resultado bruto de busca do Google.">
          <div className={styles.exports}>
            <a className={forms.buttonSecondary} href={csvUrl('clientes')} download>
              Cadastros
            </a>
            <a className={forms.buttonSecondary} href={csvUrl('envios')} download>
              Envios
            </a>
            <a className={forms.buttonSecondary} href={csvUrl('resultados')} download>
              Resultados
            </a>
          </div>
        </Card>
      </div>
    </section>
  )
}

function queueHint(brakeDays: number, avgMinutes: number | null): string {
  const parts = [`Freio de qualidade ligado em ${brakeDays} dia(s)`]
  if (avgMinutes !== null) parts.push(`da liberação ao envio, em média ${avgMinutes.toLocaleString('pt-BR')} min`)
  return parts.join(' · ') + '.'
}

function Card({
  title,
  hint,
  action,
  wide = false,
  children,
}: {
  title: string
  hint?: string
  action?: React.ReactNode
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <section className={`${styles.card} ${wide ? styles.wide : ''}`} aria-label={title}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {action}
      </div>
      {hint && <p className={styles.cardHint}>{hint}</p>}
      {children}
    </section>
  )
}

function Tiles({ summary: s }: { summary: ReportSummary }) {
  const rate = (value: number | null) => (value === null ? '—' : PCT(value))
  const tiles: { label: string; value: string; hint?: string }[] = [
    { label: 'Buscas', value: NUMBER(s.searches) },
    { label: 'Leads encontrados', value: NUMBER(s.leadsFound) },
    { label: 'Cadastrados', value: NUMBER(s.registered) },
    { label: 'Vitrines geradas', value: NUMBER(s.showcasesGenerated) },
    { label: 'Primeiros contatos', value: NUMBER(s.sent) },
    { label: 'Taxa de resposta', value: rate(s.responseRate), hint: `${s.responded} de ${s.sent}` },
    { label: 'Aceite da amostra', value: rate(s.acceptRate), hint: `${s.accepted} de ${s.sent}` },
    { label: 'Fechamento', value: rate(s.closeRate), hint: `${s.closed} de ${s.sent}` },
    { label: 'Recusas', value: NUMBER(s.refused) },
    {
      label: 'Valor fechado',
      value: s.dealValue.length === 0 ? '—' : s.dealValue.map(money).join('\n'),
      hint: s.dealValue.length > 1 ? 'criação, por moeda' : 'criação',
    },
    {
      label: 'Mensalidades',
      value: s.monthlyValue.length === 0 ? '—' : s.monthlyValue.map(money).join('\n'),
      hint: s.monthlyValue.length > 1 ? 'por mês, por moeda' : 'por mês',
    },
    {
      label: 'Tempo até a resposta',
      value: s.avgHoursToResponse === null ? '—' : `${s.avgHoursToResponse.toLocaleString('pt-BR')} h`,
      hint: 'média',
    },
    {
      label: 'Tempo até fechar',
      value: s.avgDaysToClose === null ? '—' : `${s.avgDaysToClose.toLocaleString('pt-BR')} dias`,
      hint: 'média',
    },
  ]
  return (
    <div className={styles.tiles}>
      {tiles.map((t) => (
        <div key={t.label} className={styles.tile}>
          <span className={styles.tileLabel}>{t.label}</span>
          <span className={t.value.includes('\n') ? `${styles.tileValue} ${styles.tileValueList}` : styles.tileValue}>
            {t.value}
          </span>
          {t.hint && <span className={styles.tileHint}>{t.hint}</span>}
        </div>
      ))}
    </div>
  )
}
