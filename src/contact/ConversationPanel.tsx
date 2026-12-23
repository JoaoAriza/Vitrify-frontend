import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { fetchContactPreview, sendContact } from '../api/contacts'
import { toProblem } from '../api/problem'
import { listTemplates, type TemplatePurpose } from '../api/templates'
import forms from '../styles/forms.module.css'
import type { SentState } from './SentNotice'
import { openBlankTab, sendTabTo } from './whatsapp'
import styles from './Contact.module.css'

/**
 * A proposta fica de fora: precisa do nível e dos valores, e tem o painel dela. A do site fora do ar e a da ficha sem
 * horário também: só servem de primeiro contato, e só para quem está nesses casos.
 */
const PURPOSE_SHORT: Partial<Record<TemplatePurpose, string>> = {
  AMOSTRA: 'primeiro contato com imagem',
  CONVITE: 'primeiro contato só texto',
  AMOSTRA_VIDEO: 'primeiro contato com vídeo',
  VIDEO: 'vídeo',
  BENEFICIOS_AMOSTRA: 'benefícios após o primeiro contato',
  BENEFICIOS_VIDEO: 'benefícios após o vídeo do aceite',
}

interface ConversationPanelProps {
  clientId: string
  locale: string
  onSent: (state: SentState) => void
}

/** Depois do primeiro contato: abrir a conversa (com ou sem texto pronto). Não conta no limite. */
export function ConversationPanel({ clientId, locale, onSent }: ConversationPanelProps) {
  const [templateId, setTemplateId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const templates = useQuery({ queryKey: ['message-templates'], queryFn: listTemplates })
  const preview = useQuery({
    queryKey: ['contact-preview', clientId, 'TEXTO', templateId],
    queryFn: () => fetchContactPreview(clientId, 'TEXTO', { templateId: templateId || null }),
  })

  const send = useMutation({
    mutationFn: async () => {
      const tab = openBlankTab()
      try {
        const sent = await sendContact(clientId, { kind: 'TEXTO', templateId: templateId || null })
        return { sent, copied: false, tabOpened: sendTabTo(tab, sent.url) }
      } catch (e) {
        tab?.close()
        throw e
      }
    },
    onMutate: () => setError(null),
    onSuccess: onSent,
    onError: (e) => setError(toProblem(e).detail),
  })

  const options = (templates.data ?? []).flatMap((t) => {
    const purpose = PURPOSE_SHORT[t.purpose]
    return t.locale === locale && purpose ? [{ ...t, purpose }] : []
  })
  const p = preview.data

  return (
    <section className={styles.panel} aria-labelledby="conversation-title">
      <div className={styles.panelHeader}>
        <h2 id="conversation-title" className={styles.panelTitle}>
          Conversa
        </h2>
        <span className={forms.hint}>Primeiro contato já feito · não conta no limite diário</span>
      </div>

      <div className={forms.field}>
        <label className={forms.label} htmlFor="conversation-template">
          Texto pronto
        </label>
        <select
          id="conversation-template"
          className={forms.input}
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
        >
          <option value="">Nenhum — só abrir a conversa</option>
          {options.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.purpose})
            </option>
          ))}
        </select>
      </div>

      {p?.message && <p className={styles.messageText}>{p.message}</p>}
      {p && p.blockers.length > 0 && (
        <ul className={styles.blockers}>
          {p.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      <div className={forms.actions}>
        <button
          type="button"
          className={forms.button}
          disabled={!p?.canSend || send.isPending}
          onClick={() => send.mutate()}
        >
          {send.isPending ? 'Abrindo…' : 'Abrir conversa'}
        </button>
      </div>
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
