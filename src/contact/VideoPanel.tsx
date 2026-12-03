import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { fetchContactPreview } from '../api/contacts'
import { toProblem } from '../api/problem'
import { PENDING_VIDEOS_KEY } from '../api/videos'
import forms from '../styles/forms.module.css'
import { FollowUpPreview } from './FollowUp'
import type { SentState } from './SentNotice'
import { openVideo } from './videoFlow'
import styles from './Contact.module.css'

interface VideoPanelProps {
  clientId: string
  businessName: string
  onSent: (state: SentState) => void
}

/** Depois do aceite da amostra: o vídeo da vitrine, fora do limite diário (HANDOFF §4.9). */
export function VideoPanel({ clientId, businessName, onSent }: VideoPanelProps) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  const preview = useQuery({
    queryKey: ['contact-preview', clientId, 'VIDEO'],
    queryFn: () => fetchContactPreview(clientId, 'VIDEO'),
    // Vídeo ainda gerando: atualiza sozinho.
    refetchInterval: (query) => (query.state.data?.blockers.some((b) => b.includes('sendo gerado')) ? 10_000 : false),
  })

  const send = useMutation({
    mutationFn: () => openVideo(clientId, businessName),
    onMutate: () => setError(null),
    onSuccess: (state) => {
      queryClient.invalidateQueries({ queryKey: PENDING_VIDEOS_KEY })
      onSent(state)
    },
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

  return (
    <section className={styles.panel} aria-labelledby="video-title">
      <div className={styles.panelHeader}>
        <h2 id="video-title" className={styles.panelTitle}>
          Vídeo da vitrine
        </h2>
        <span className={forms.hint}>Amostra aceita · não conta no limite diário</span>
      </div>
      {p.blockers.length > 0 && (
        <ul className={styles.blockers} aria-label="O que impede o envio do vídeo">
          {p.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      {!p.showcase && (
        <p className={forms.hint}>
          <Link to={`/clientes/${clientId}/vitrines`}>Escolher a vitrine do vídeo</Link>
        </p>
      )}
      {p.message && <p className={styles.messageText}>{p.message}</p>}
      <FollowUpPreview text={p.followUp} after="vídeo" />
      <div className={forms.actions}>
        <button type="button" className={forms.button} disabled={!p.canSend || send.isPending} onClick={() => send.mutate()}>
          {send.isPending ? 'Abrindo…' : 'Enviar vídeo'}
        </button>
      </div>
      <p className={forms.hint}>
        Baixa o envio.mp4 e abre a conversa com o texto: envie o texto e anexe o vídeo
        {p.followUp && '; depois, copie aqui a frase de benefícios e envie também'}.
      </p>
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
