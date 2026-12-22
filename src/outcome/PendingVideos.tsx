import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toProblem } from '../api/problem'
import { fetchPendingVideos, PENDING_VIDEOS_KEY, type PendingVideo } from '../api/videos'
import { SentNotice, type SentState } from '../contact/SentNotice'
import { openVideo } from '../contact/videoFlow'
import forms from '../styles/forms.module.css'
import styles from './Outcome.module.css'

function blocker(video: PendingVideo): string | null {
  if (video.ready || video.videoStatus === null) return null
  if (video.videoStatus === 'ERRO') return `Vídeo com erro${video.videoError ? `: ${video.videoError}` : ''}`
  return 'Vídeo ainda sendo gerado'
}

/** Painel "Vídeos a enviar" (HANDOFF §4.9): quem aceitou a amostra, fora do limite diário. */
export function PendingVideos() {
  const queryClient = useQueryClient()
  const [sent, setSent] = useState<SentState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const videos = useQuery({
    queryKey: PENDING_VIDEOS_KEY,
    queryFn: fetchPendingVideos,
    // Algum vídeo ainda gerando: atualiza sozinho.
    refetchInterval: (query) =>
      query.state.data?.some((v) => v.videoStatus === 'PENDENTE' || v.videoStatus === 'GERANDO') ? 15_000 : false,
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: PENDING_VIDEOS_KEY })
    queryClient.invalidateQueries({ queryKey: ['clients'] })
  }

  const send = useMutation({
    mutationFn: (video: PendingVideo) => openVideo(video.clientId, video.businessName),
    onMutate: () => setError(null),
    onSuccess: (state) => {
      setSent(state)
      refresh()
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  if (videos.isPending) return <p className={forms.hint}>Carregando…</p>
  if (videos.isError) return <p className={forms.hint}>Lista de vídeos indisponível.</p>

  return (
    <div className={styles.what}>
      {sent && (
        <SentNotice
          key={sent.sent.contactId}
          state={sent}
          onUndone={() => {
            setSent(null)
            refresh()
          }}
          onDismiss={() => setSent(null)}
        />
      )}
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
      {videos.data.length === 0 ? (
        <p className={forms.hint}>
          Ninguém esperando vídeo. Registre “amostra aceita” em <Link to="/respostas">Respostas</Link>.
        </p>
      ) : (
        <ul className={styles.timeline}>
          {videos.data.map((video) => {
            const reason = blocker(video)
            return (
              <li key={video.clientId} className={styles.inline}>
                <Link to={`/clientes/${video.clientId}/historico`}>{video.businessName}</Link>
                <span className={forms.hint}>{video.city}</span>
                {reason && <span className={forms.hint}>· {reason}</span>}
                {video.videoStatus === null && (
                  <span className={forms.hint}>
                    · Sem vídeo: <Link to={`/clientes/${video.clientId}/vitrines`}>escolher a vitrine</Link>
                  </span>
                )}
                <button
                  type="button"
                  className={forms.buttonSecondary}
                  disabled={!video.ready || send.isPending}
                  onClick={() => send.mutate(video)}
                >
                  Enviar vídeo
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
