import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { fetchContactPreview, sendContact } from '../api/contacts'
import { toProblem } from '../api/problem'
import { LOCALE_LABELS, TEMPLATES } from '../clients/constants'
import forms from '../styles/forms.module.css'
import type { SentState } from './SentNotice'
import { copyImageToClipboard, openBlankTab, sendTabTo } from './whatsapp'
import styles from './Contact.module.css'

interface FirstContactPanelProps {
  clientId: string
  onSent: (state: SentState) => void
}

/**
 * Primeiro contato (HANDOFF §4.5/§4.9). O backend decide se pode (limite, intervalo, não
 * contatar, já contatado) — a tela só mostra os motivos e nunca recebe o link antes do envio.
 */
export function FirstContactPanel({ clientId, onSent }: FirstContactPanelProps) {
  const [error, setError] = useState<string | null>(null)

  const preview = useQuery({
    queryKey: ['contact-preview', clientId, 'AMOSTRA'],
    queryFn: () => fetchContactPreview(clientId, 'AMOSTRA'),
    // Bloqueado pelo intervalo: atualiza sozinho até liberar.
    refetchInterval: (query) => (query.state.data?.nextAllowedAt ? 10_000 : false),
  })

  const send = useMutation({
    mutationFn: async () => {
      const data = preview.data!
      // 1) Copia o PNG enquanto esta aba ainda tem o foco.
      let copied = false
      if (data.showcase) {
        try {
          await copyImageToClipboard(data.showcase.pngUrl)
          copied = true
        } catch {
          copied = false
        }
      }
      // 2) Aba nova ainda dentro do clique; 3) o backend registra (ou recusa) e dá o link.
      const tab = openBlankTab()
      try {
        const sent = await sendContact(clientId, { kind: 'AMOSTRA', showcaseId: data.showcase?.id })
        return { sent, copied, tabOpened: sendTabTo(tab, sent.url) }
      } catch (e) {
        tab?.close()
        throw e
      }
    },
    onMutate: () => setError(null),
    onSuccess: onSent,
    onError: (e) => setError(toProblem(e).detail),
  })

  if (preview.isPending) return <p className={forms.hint}>Carregando…</p>
  if (preview.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(preview.error).detail}
      </p>
    )
  }

  const p = preview.data
  const template = TEMPLATES.find((t) => t.code === p.showcase?.templateCode)

  return (
    <section className={styles.panel} aria-labelledby="first-contact-title">
      <div className={styles.panelHeader}>
        <h2 id="first-contact-title" className={styles.panelTitle}>
          Primeiro contato
        </h2>
        <span className={styles.counter}>
          Hoje: {p.sentToday} de {p.dailyCap}
        </span>
      </div>

      {p.blockers.length > 0 && (
        <ul className={styles.blockers} aria-label="O que impede o envio">
          {p.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      <div className={styles.compose}>
        <div className={styles.message}>
          <span className={forms.label}>
            Mensagem · {LOCALE_LABELS[p.locale] ?? p.locale}
            {p.templateName && <span className={forms.hint}> · template “{p.templateName}”</span>}
          </span>
          <p className={styles.messageText}>{p.message ?? '—'}</p>
        </div>

        {p.showcase && (
          <figure className={styles.sample}>
            <img src={p.showcase.pngUrl} alt="Amostra que vai junto" className={styles.sampleImage} loading="lazy" />
            <figcaption className={forms.hint}>
              {template?.label ?? p.showcase.templateCode} · v{p.showcase.version} ·{' '}
              <a href={p.showcase.pngUrl} download>
                Baixar PNG
              </a>
            </figcaption>
          </figure>
        )}
      </div>

      <div className={forms.actions}>
        <button
          type="button"
          className={forms.button}
          disabled={!p.canSend || send.isPending}
          onClick={() => send.mutate()}
        >
          {send.isPending ? 'Abrindo…' : 'Enviar agora'}
        </button>
        <span className={forms.hint}>
          Copia a imagem e abre o WhatsApp com o texto. Você envia o texto e cola a imagem (Ctrl+V).
        </span>
      </div>

      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
