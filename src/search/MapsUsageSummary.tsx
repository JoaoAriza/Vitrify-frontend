import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { fetchMapsUsage, USAGE_KEY } from '../api/searches'
import forms from '../styles/forms.module.css'

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return MONTH.format(new Date(Date.UTC(y, m - 1, 15)))
}

/**
 * Widget do painel (HANDOFF §4.2): "Uso do mês: X / 1.000 (limite local 900) — custo
 * estimado US$ Y". A trava de verdade é a do backend; isto só mostra.
 */
export function MapsUsageSummary() {
  const usage = useQuery({ queryKey: USAGE_KEY, queryFn: fetchMapsUsage })

  if (usage.isPending) return <p className={forms.hint}>Carregando…</p>
  if (usage.isError) return <p className={forms.hint}>Uso do Google indisponível.</p>

  const u = usage.data
  return (
    <div>
      <p style={{ margin: 0 }}>
        Uso de {monthLabel(u.month)}: <strong>{u.used.toLocaleString('pt-BR')}</strong> /{' '}
        {u.freeTier.toLocaleString('pt-BR')} grátis (limite local {u.limit.toLocaleString('pt-BR')}) — custo estimado{' '}
        {USD.format(u.estimatedCostUsd)}
      </p>
      <p className={forms.hint} style={{ margin: 0 }}>
        Geocoding (cidade inteira): {u.geocodingUsed.toLocaleString('pt-BR')} /{' '}
        {u.geocodingFreeTier.toLocaleString('pt-BR')} grátis (limite local {u.geocodingLimit.toLocaleString('pt-BR')})
      </p>
      <p className={forms.hint} style={{ margin: 0 }}>
        Detalhes (comodidades e nota): {u.detailsUsed.toLocaleString('pt-BR')} /{' '}
        {u.detailsFreeTier.toLocaleString('pt-BR')} grátis (limite local {u.detailsLimit.toLocaleString('pt-BR')})
      </p>
      {u.webState === 'ON' && (
        <p className={forms.hint} style={{ margin: 0 }}>
          Verificação na web (Tavily): {u.webUsed.toLocaleString('pt-BR')} / {u.webFreeTier.toLocaleString('pt-BR')}{' '}
          grátis (limite local {u.webLimit.toLocaleString('pt-BR')})
        </p>
      )}
      {u.webState === 'ON' && u.exaConfigured && (
        <p className={forms.hint} style={{ margin: 0 }}>
          Reserva (Exa): {u.exaUsed.toLocaleString('pt-BR')} / {u.exaFreeTier.toLocaleString('pt-BR')} grátis (limite
          local {u.exaLimit.toLocaleString('pt-BR')}){u.webVia === 'EXA' && ' · em uso agora'}
        </p>
      )}
      {!u.keyConfigured && (
        <p className={forms.warning} role="alert">
          Chave do Google não configurada: preencha GOOGLE_MAPS_API_KEY no .env do backend e reinicie.
        </p>
      )}
      {u.blocked && (
        <p className={forms.warning} role="alert">
          Limite local do mês atingido: novas buscas estão bloqueadas até o mês virar (ou suba o limite em{' '}
          <Link to="/configuracoes">Configurações</Link>, até {u.hardLimit.toLocaleString('pt-BR')}).
        </p>
      )}
    </div>
  )
}
