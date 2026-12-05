import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getClient, type ClientStatus } from '../api/clients'
import { addNote, fetchTimeline, markResponded, type TimelineEvent } from '../api/outcomes'
import { toProblem } from '../api/problem'
import { PENDING_VIDEOS_KEY } from '../api/videos'
import { ClientHeader } from '../clients/ClientHeader'
import { STATUS_LABELS } from '../clients/constants'
import { clientMeta } from '../clients/format'
import { formatDateTime } from '../contact/format'
import { OutcomeForm } from '../outcome/OutcomeForm'
import { TIMELINE_LABELS } from '../outcome/labels'
import forms from '../styles/forms.module.css'
import styles from '../outcome/Outcome.module.css'

const AFTER_CONTACT: ClientStatus[] = [
  'ENVIADO',
  'RESPONDEU',
  'AMOSTRA_ACEITA',
  'VIDEO_ENVIADO',
  'FECHADO',
  'RECUSOU',
  'SEM_RESPOSTA',
  'SEM_WHATSAPP',
]

const DAY = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

/**
 * Aba "Histórico" do cliente (HANDOFF §4.6): onde está no funil, "respondeu", nota, registrar
 * resultado e a timeline com tudo o que aconteceu.
 */
export function HistoryPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const client = useQuery({ queryKey: ['client', id], queryFn: () => getClient(id) })
  const timeline = useQuery({ queryKey: ['timeline', id], queryFn: () => fetchTimeline(id) })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['timeline', id] }),
      queryClient.invalidateQueries({ queryKey: ['client', id] }),
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
      queryClient.invalidateQueries({ queryKey: ['contact-preview', id] }),
      queryClient.invalidateQueries({ queryKey: ['proposal', id] }), // respondeu libera, recusou impede
      queryClient.invalidateQueries({ queryKey: PENDING_VIDEOS_KEY }),
      queryClient.invalidateQueries({ queryKey: ['queue'] }), // recusas mexem no freio
    ])

  const responded = useMutation({
    mutationFn: () => markResponded(id, note.trim() || null),
    onMutate: () => setError(null),
    onSuccess: () => {
      setNote('')
      void refresh()
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  const saveNote = useMutation({
    mutationFn: () => addNote(id, note.trim()),
    onMutate: () => setError(null),
    onSuccess: () => {
      setNote('')
      void refresh()
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  if (client.isPending) return <p className={forms.hint}>Carregando…</p>
  if (client.isError) {
    return (
      <section>
        <ClientHeader title="Cliente" clientId={id} />
        <p className={forms.alert} role="alert">
          {toProblem(client.error).detail}
        </p>
      </section>
    )
  }

  const c = client.data
  const t = timeline.data
  const contacted = AFTER_CONTACT.includes(c.status)

  return (
    <section>
      <ClientHeader title={c.businessName} meta={clientMeta(c)} clientId={id} />

      <div className={styles.layout}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Situação: {STATUS_LABELS[c.status]}</h2>
          {t?.noResponseAt && (
            <p className={forms.hint}>
              Vira “sem resposta” em {DAY.format(new Date(t.noResponseAt))} se nada acontecer ({t.noResponseDays} dias
              sem atualização).
            </p>
          )}
          {c.status === 'AMOSTRA_ACEITA' && (
            <p className={forms.hint}>
              Amostra aceita: o vídeo já pode sair pela aba <Link to={`/clientes/${id}/contato`}>Contato</Link>.
            </p>
          )}

          {!contacted && <p className={forms.hint}>Resposta e resultado aparecem depois do primeiro contato.</p>}

          <div className={forms.field}>
            <label className={forms.label} htmlFor="history-note">
              {contacted ? 'Resposta ou nota' : 'Nota'}
            </label>
            <div className={styles.inline}>
              <input
                id="history-note"
                className={forms.input}
                placeholder={contacted ? 'Ex.: pediu o preço' : 'Ex.: indicação do Carlos'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {contacted && (
                <button
                  type="button"
                  className={forms.buttonSecondary}
                  disabled={responded.isPending}
                  onClick={() => responded.mutate()}
                >
                  Cliente respondeu
                </button>
              )}
              <button
                type="button"
                className={forms.linkButton}
                disabled={saveNote.isPending || note.trim() === ''}
                onClick={() => saveNote.mutate()}
              >
                Salvar nota
              </button>
            </div>
          </div>
          {error && (
            <p className={forms.alert} role="alert">
              {error}
            </p>
          )}

          {contacted && (
            <>
              <h3 className={styles.panelTitle}>Registrar resultado</h3>
              <OutcomeForm clientId={id} onSaved={() => void refresh()} />
            </>
          )}
        </div>

        <section className={styles.panel} aria-labelledby="timeline-title">
          <h2 id="timeline-title" className={styles.panelTitle}>
            Timeline
          </h2>
          {timeline.isPending && <p className={forms.hint}>Carregando…</p>}
          {timeline.isError && (
            <p className={forms.alert} role="alert">
              {toProblem(timeline.error).detail}
            </p>
          )}
          {t && (
            <ol className={styles.timeline}>
              {t.events.map((event, index) => (
                <TimelineItem key={`${event.at}-${index}`} event={event} />
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  )
}

function TimelineItem({ event }: { event: TimelineEvent }) {
  const long = (event.detail?.length ?? 0) > 160
  return (
    <li className={`${styles.event} ${event.undone ? styles.undone : ''}`}>
      <span className={styles.when}>
        {formatDateTime(event.at)}
        <br />
        {TIMELINE_LABELS[event.type]}
      </span>
      <div className={styles.what}>
        <span className={styles.title}>
          {event.title}
          {event.auto && <span className={styles.tag}>automático</span>}
        </span>
        {event.detail &&
          (long ? (
            <details>
              <summary className={forms.hint}>Mensagem</summary>
              <p className={styles.detail}>{event.detail}</p>
            </details>
          ) : (
            <p className={styles.detail}>{event.detail}</p>
          ))}
      </div>
    </li>
  )
}
