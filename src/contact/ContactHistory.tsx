import type { ContactRecord } from '../api/contacts'
import { LOCALE_LABELS } from '../clients/constants'
import forms from '../styles/forms.module.css'
import { formatDateTime, KIND_LABELS } from './format'
import styles from './Contact.module.css'

export function ContactHistory({ contacts }: { contacts: ContactRecord[] }) {
  return (
    <section className={styles.panel} aria-labelledby="history-title">
      <h2 id="history-title" className={styles.panelTitle}>
        Histórico de envios
      </h2>
      {contacts.length === 0 ? (
        <p className={forms.hint}>Nada enviado ainda.</p>
      ) : (
        <ol className={styles.history}>
          {contacts.map((c) => (
            <li key={c.id} className={c.undone ? styles.undone : undefined}>
              <div className={styles.historyHeader}>
                <strong>{KIND_LABELS[c.kind]}</strong>
                <span className={forms.hint}>
                  {c.firstContactMode === 'TEXTO' && 'só texto · '}
                  {c.firstContactMode === 'VIDEO' && 'com vídeo · '}
                  {formatDateTime(c.sentAt)} · {LOCALE_LABELS[c.locale] ?? c.locale}
                </span>
                {c.undone && <span className={styles.tag}>desfeito</span>}
              </div>
              {c.message ? (
                <details>
                  <summary className={forms.hint}>Mensagem enviada</summary>
                  <p className={styles.messageText}>{c.message}</p>
                </details>
              ) : (
                <span className={forms.hint}>Só abriu a conversa.</span>
              )}
              {c.followUp && (
                <details>
                  <summary className={forms.hint}>Frase de benefícios</summary>
                  <p className={styles.messageText}>{c.followUp}</p>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
