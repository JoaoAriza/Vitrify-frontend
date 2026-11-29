import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import styles from './Report.module.css'

/*
 * Os gráficos do dashboard, com as especificações do método de visualização:
 * barras ≤ 24 px com 4 px arredondados só na ponta de dado, linhas de 2 px com pontos de 8 px
 * e anel na cor da superfície, grade e eixos em linha fina e discreta, tooltip com o valor em
 * destaque, texto sempre na cor de texto (a cor fica na marca), uma série = uma cor e sem
 * legenda (o título diz o que é); duas ou mais = legenda.
 */

export interface Series {
  key: string
  label: string
  /** "var(--series-1)" etc. */
  color: string
}

const AXIS_TICK = { fill: 'var(--viz-ink-muted)', fontSize: 12 }
const BAR = 20

type Formatter = (value: number) => string

export function Legend({ series, kind }: { series: Series[]; kind: 'rect' | 'line' }) {
  return (
    <ul className={styles.legend}>
      {series.map((s) => (
        <li key={s.key}>
          <span className={kind === 'rect' ? styles.keyRect : styles.keyLine} style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/** O que o Recharts passa para o conteúdo do tooltip (só o que usamos). */
interface TooltipState {
  active?: boolean
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown; payload?: unknown }>
  label?: unknown
}

function SeriesTooltip({
  active,
  payload,
  label,
  series,
  format,
  title,
}: TooltipState & { series: Series[]; format: Formatter; title?: (label: string) => string }) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{title ? title(String(label)) : String(label)}</p>
      {series.map((s) => {
        const entry = payload.find((p) => p.dataKey === s.key)
        if (!entry || entry.value === undefined || entry.value === null) return null
        return (
          <div key={s.key} className={styles.tooltipRow}>
            <span className={styles.keyLine} style={{ background: s.color }} />
            <strong>{format(Number(entry.value))}</strong>
            <span>{s.label}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Barras horizontais de uma série (funil, aceite por dimensão, motivos): um tom, valor na ponta. */
export function HorizontalBars({
  data,
  category,
  value,
  label,
  format = (v) => v.toLocaleString('pt-BR'),
}: {
  data: object[]
  category: string
  value: string
  label: string
  format?: Formatter
}) {
  const height = Math.max(120, data.length * 34 + 16)
  const series: Series[] = [{ key: value, label, color: 'var(--series-1)' }]
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 4 }}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis
            type="category"
            dataKey={category}
            width={150}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: 'var(--viz-axis)' }}
          />
          <Tooltip
            cursor={{ fill: 'var(--viz-grid)', opacity: 0.6 }}
            content={(props: TooltipState) => <SeriesTooltip {...props} series={series} format={format} />}
          />
          <Bar dataKey={value} fill="var(--series-1)" barSize={BAR} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList
              dataKey={value}
              position="right"
              formatter={(v: unknown) => (v === null || v === undefined ? '—' : format(Number(v)))}
              style={{ fill: 'var(--color-text)', fontSize: 12 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Linhas no MESMO eixo (enviados × aceitos): legenda + valor no fim de cada linha. */
export function Lines({
  data,
  x,
  series,
  formatX,
}: {
  data: object[]
  x: string
  series: Series[]
  formatX: (value: string) => string
}) {
  const last = data.length - 1
  return (
    <>
      <Legend series={series} kind="line" />
      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 12, right: 32, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey={x} tickFormatter={formatX} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'var(--viz-axis)' }} />
            <YAxis allowDecimals={false} width={36} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: 'var(--viz-axis)', strokeWidth: 1 }}
              content={(props: TooltipState) => (
                <SeriesTooltip {...props} series={series} format={(v) => v.toLocaleString('pt-BR')} title={formatX} />
              )}
            />
            {series.map((s) => (
              <Line
                key={s.key}
                type="linear"
                dataKey={s.key}
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                activeDot={{ r: 5, fill: s.color, stroke: 'var(--color-surface)', strokeWidth: 2 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey={s.key}
                  content={({ index, x: lx, y: ly, value }) =>
                    index === last ? (
                      <text x={Number(lx) + 8} y={Number(ly) + 4} fontSize={12} fill="var(--color-text)">
                        {String(value)}
                      </text>
                    ) : null
                  }
                />
              </Line>
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

/** Colunas de uma série (taxa por dia/hora, uso do Google), com linha de referência opcional. */
export function Columns({
  data,
  x,
  value,
  label,
  format = (v) => v.toLocaleString('pt-BR'),
  formatX = (v) => v,
  reference,
  height = 220,
}: {
  data: object[]
  x: string
  value: string
  label: string
  format?: Formatter
  formatX?: (value: string) => string
  reference?: { y: number; label: string }
  height?: number
}) {
  const series: Series[] = [{ key: value, label, color: 'var(--series-1)' }]
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 16, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
          <XAxis dataKey={x} tickFormatter={formatX} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'var(--viz-axis)' }} interval="preserveStartEnd" />
          <YAxis width={44} tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(v: number) => format(v)} />
          <Tooltip
            cursor={{ fill: 'var(--viz-grid)', opacity: 0.6 }}
            content={(props: TooltipState) => <SeriesTooltip {...props} series={series} format={format} title={formatX} />}
          />
          {reference && (
            <ReferenceLine
              y={reference.y}
              stroke="var(--viz-ink-muted)"
              strokeWidth={1}
              label={{ value: reference.label, position: 'insideTopRight', fill: 'var(--viz-ink-muted)', fontSize: 11 }}
            />
          )}
          <Bar dataKey={value} fill="var(--series-1)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Colunas empilhadas (fila do dia): legenda; 2 px de superfície entre os segmentos. */
export function StackedColumns({
  data,
  x,
  series,
  formatX,
}: {
  data: object[]
  x: string
  series: Series[]
  formatX: (value: string) => string
}) {
  return (
    <>
      <Legend series={series} kind="rect" />
      <div style={{ width: '100%', height: 240 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey={x} tickFormatter={formatX} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'var(--viz-axis)' }} />
            <YAxis allowDecimals={false} width={36} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ fill: 'var(--viz-grid)', opacity: 0.6 }}
              content={(props: TooltipState) => (
                <SeriesTooltip {...props} series={series} format={(v) => v.toLocaleString('pt-BR')} title={formatX} />
              )}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="dia"
                fill={s.color}
                stroke="var(--color-surface)"
                strokeWidth={2}
                maxBarSize={24}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

/** A versão em tabela de cada cartão (acessível, e o lugar dos valores sem rótulo). */
export function TableView({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className={styles.tableView}>
      <summary>Ver tabela</summary>
      <table className={styles.table}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
