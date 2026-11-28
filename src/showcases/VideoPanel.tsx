import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { regenerateVideo, type Showcase } from '../api/showcases'
import forms from '../styles/forms.module.css'
import styles from './VideoPanel.module.css'

interface VideoPanelProps {
  showcase: Showcase
  /** O vídeo só é gerado na versão mais recente; nas antigas, fica parado. */
  isLatest: boolean
}

function seconds(ms: number | null) {
  return ms ? `${Math.round(ms / 1000)} s` : ''
}

/**
 * Vídeo de rolagem do modelo preferido (HANDOFF §4.4.1). Gerar não é enviar: o vídeo só vai
 * para o cliente depois que ele aceitar a amostra (regra 10).
 */
export function VideoPanel({ showcase, isLatest }: VideoPanelProps) {
  const queryClient = useQueryClient()
  const retry = useMutation({
    mutationFn: () => regenerateVideo(showcase.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['showcases', showcase.clientId] }),
  })

  const retryButton = (label: string) => (
    <button type="button" className={forms.linkButton} onClick={() => retry.mutate()} disabled={retry.isPending}>
      {retry.isPending ? 'Enviando para a fila…' : label}
    </button>
  )

  return (
    <section className={styles.panel} aria-label="Vídeo da vitrine">
      <h3 className={styles.title}>Vídeo</h3>

      {showcase.videoStatus === 'PENDENTE' && (
        <p className={forms.hint} role="status">
          {isLatest ? 'Na fila para gerar.' : 'Versão antiga: o vídeo é gerado só a partir da versão mais recente.'}
        </p>
      )}

      {showcase.videoStatus === 'GERANDO' && (
        <p className={forms.hint} role="status">
          Gerando o vídeo — leva alguns minutos (Chromium + FFmpeg). Esta tela atualiza sozinha.
        </p>
      )}

      {showcase.videoStatus === 'ERRO' && (
        <div className={styles.error} role="alert">
          <p>
            Não foi possível gerar o vídeo ({showcase.videoAttempts}{' '}
            {showcase.videoAttempts === 1 ? 'tentativa' : 'tentativas'}).
          </p>
          {showcase.videoError && <p className={styles.reason}>{showcase.videoError}</p>}
          {isLatest && retryButton('Tentar de novo')}
        </div>
      )}

      {showcase.videoStatus === 'PRONTO' && showcase.videoMasterUrl && (
        <>
          <video
            className={styles.player}
            controls
            muted
            playsInline
            preload="none"
            poster={showcase.videoPosterUrl ?? undefined}
            src={showcase.videoMasterUrl}
          />
          <div className={styles.actions}>
            {showcase.videoUrl && (
              <a className={forms.buttonSecondary} href={showcase.videoUrl} download>
                Baixar envio.mp4
              </a>
            )}
            <span className={forms.hint}>{seconds(showcase.videoDurationMs)} · até 15 MB</span>
            {isLatest && retryButton('Regerar')}
          </div>
          <p className={forms.hint}>Só envie ao cliente depois que ele aceitar a amostra.</p>
        </>
      )}

      {retry.isError && (
        <p className={forms.error} role="alert">
          {toProblem(retry.error).detail}
        </p>
      )}
    </section>
  )
}
