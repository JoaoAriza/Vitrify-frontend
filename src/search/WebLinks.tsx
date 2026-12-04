import type { WebLinkKind, WebFindings } from '../api/searches'
import forms from '../styles/forms.module.css'
import { websiteLabel } from './labels'
import styles from './Search.module.css'

const KINDS: { kind: WebLinkKind; field: 'website' | 'instagram' | 'facebook' }[] = [
  { kind: 'WEBSITE', field: 'website' },
  { kind: 'INSTAGRAM', field: 'instagram' },
  { kind: 'FACEBOOK', field: 'facebook' },
]

/**
 * O que a verificação na web achou: o certo aparece como "na web"; o que pode ser de outro negócio
 * com o mesmo nome pede para conferir, e só vale depois do "É dele".
 */
export function WebLinks({
  web,
  name,
  busy,
  onDecide,
}: {
  web: WebFindings
  name: string
  busy: boolean
  /** Sem ela (já importado), só mostra. */
  onDecide?: (kind: WebLinkKind, mine: boolean) => void
}) {
  const found = KINDS.flatMap(({ kind, field }) => {
    const link = web[field]
    return link ? [{ kind, link }] : []
  })
  if (found.length === 0) return <span className={forms.hint}>nada na web</span>

  return (
    <ul className={styles.webLinks}>
      {found.map(({ kind, link }) => {
        const label = websiteLabel(link.url) ?? link.url
        return (
          <li key={kind}>
            <a href={link.url} target="_blank" rel="noopener noreferrer" title={link.url}>
              {label}
            </a>
            <div className={styles.webDecision}>
              <span className={link.sure ? forms.hint : styles.confirm}>{link.sure ? 'na web' : 'Confira'}</span>
              {onDecide && !link.sure && (
                <button
                  type="button"
                  className={forms.linkButton}
                  disabled={busy}
                  aria-label={`${label} é de ${name}`}
                  onClick={() => onDecide(kind, true)}
                >
                  É dele
                </button>
              )}
              {onDecide && (
                <button
                  type="button"
                  className={forms.linkButton}
                  disabled={busy}
                  aria-label={`${label} não é de ${name}`}
                  onClick={() => onDecide(kind, false)}
                >
                  Não é
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
