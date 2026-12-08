import type { WebCheckProgress } from '../api/searches'
import forms from '../styles/forms.module.css'
import styles from './Search.module.css'

/**
 * A verificação na web depois da busca: quem parece não ter site é pesquisado pelo nome, porque
 * muito negócio tem site ou Instagram e não ligou à ficha do Maps. Anda sozinha; o botão é para
 * os que ficaram de fora (cidade inteira, fim dos créditos, rede).
 */
export function WebCheckStatus({
  progress,
  hidingSites,
  busy,
  onCheck,
}: {
  progress: WebCheckProgress
  /** "Só sem site" está marcado: quem tem site achado na web não aparece na lista. */
  hidingSites: boolean
  busy: boolean
  onCheck: () => void
}) {
  const { state, running, checked, pending, sites, toConfirm, error, byExa, via } = progress
  const total = checked + pending
  const byReserve = byExa > 0 ? ` (${byExa} pela Exa, a reserva)` : ''

  if (state === 'NO_KEY' && pending > 0) {
    return (
      <p className={forms.hint}>
        Verificação na web desligada: {pending} resultado(s) podem ter site que não está no Maps. Para ligar, preencha a
        TAVILY_API_KEY (ou a EXA_API_KEY) no .env do backend (grátis, sem cartão) e reinicie.
      </p>
    )
  }
  if (running) {
    return (
      <p className={`${forms.hint} ${styles.progress}`} role="status">
        <progress value={checked} max={Math.max(total, 1)} aria-label="Verificados na web" />
        <span>
          Conferindo na web quem parece não ter site: {checked} de {total}
          {via === 'EXA' && ' · pela Exa (a Tavily está sem créditos ou no limite)'}
        </span>
      </p>
    )
  }

  return (
    <>
      {checked > 0 && (
        <p className={forms.hint} role="status">
          Na web: {checked} verificado(s){byReserve} · {sites} com site que não está no Maps
          {sites > 0 && hidingSites && ' (fora da lista: desmarque “Só sem site” para ver)'}
          {toConfirm > 0 && ` · ${toConfirm} para você conferir`}
        </p>
      )}
      {error && (
        <p className={forms.warning} role="alert">
          A verificação na web parou: {error}
        </p>
      )}
      {state === 'ON' && pending > 0 && (
        <p className={styles.progress}>
          <button type="button" className={forms.buttonSecondary} disabled={busy} onClick={onCheck}>
            {busy ? 'Começando…' : `Verificar ${pending} na web`}
          </button>
          <span className={forms.hint}>
            Usa 1 verificação por resultado, às vezes 2{via === 'EXA' ? ', pela Exa (a reserva)' : ''}.
          </span>
        </p>
      )}
    </>
  )
}
