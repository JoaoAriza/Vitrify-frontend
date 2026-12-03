import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { requestVideo, type Showcase } from '../api/showcases'
import { templateLabel } from '../clients/constants'
import forms from '../styles/forms.module.css'
import styles from './VideoPanel.module.css'

interface VideoPanelProps {
  showcase: Showcase
  /** O vídeo só é gerado na versão mais recente; nas antigas, fica parado. */
  isLatest: boolean
  /** O outro modelo desta versão que está com o vídeo: escolher este tira o vídeo dele. */
  other?: Showcase
}

function seconds(ms: number | null) {
  return ms ? `${Math.round(ms / 1000)} s` : ''
}

/**
 * Vídeo de rolagem da vitrine que o dono escolher, uma por versão (HANDOFF §4.4.1). Gerar não é
 * enviar: o vídeo só vai para o cliente depois que ele aceitar a amostra (regra 10).
 */
export function VideoPanel({ showcase, isLatest, other }: VideoPanelProps) {
  const queryClient = useQueryClient()
  const label = templateLabel(showcase.templateCode)
  const request = useMutation({
    mutationFn: () => requestVideo(showcase.id),
    // Também se falhar: pode ser que outro modelo já esteja sendo gerado (outra aba).
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['showcases', showcase.clientId] })
      queryClient.invalidateQueries({ queryKey: ['contact-preview', showcase.clientId] })
    },
  })

  if (!showcase.videoStatus && !isLatest) return null

  const swap = () => {
    const otherLabel = other ? templateLabel(other.templateCode) : ''
    if (
      other?.videoStatus !== 'PRONTO' ||
      window.confirm(
        `Trocar o vídeo para o modelo ${label}? O vídeo do ${otherLabel} é apagado e o novo leva alguns minutos.`,
      )
    ) {
      request.mutate()
    }
  }

  const retryButton = (text: string) => (
    <button type="button" className={forms.linkButton} onClick={() => request.mutate()} disabled={request.isPending}>
      {request.isPending ? 'Enviando para a fila…' : text}
    </button>
  )

  return (
    <section className={styles.panel} aria-label={`Vídeo da vitrine ${label}`}>
      <h3 className={styles.title}>Vídeo</h3>

      {!showcase.videoStatus && !other && (
        <div className={styles.actions}>
          <button
            type="button"
            className={forms.buttonSecondary}
            aria-label={`Gerar vídeo do modelo ${label}`}
            onClick={() => request.mutate()}
            disabled={request.isPending}
          >
            {request.isPending ? 'Enviando para a fila…' : 'Gerar vídeo'}
          </button>
        </div>
      )}

      {!showcase.videoStatus && other?.videoStatus === 'GERANDO' && (
        <p className={forms.hint}>
          O vídeo do {templateLabel(other.templateCode)} está sendo gerado. Para trocar, espere terminar.
        </p>
      )}

      {!showcase.videoStatus && other && other.videoStatus !== 'GERANDO' && (
        <div className={styles.actions}>
          <span className={forms.hint}>O vídeo está no {templateLabel(other.templateCode)}.</span>
          <button
            type="button"
            className={forms.linkButton}
            aria-label={`Trocar para este: vídeo do modelo ${label}`}
            onClick={swap}
            disabled={request.isPending}
          >
            {request.isPending ? 'Enviando para a fila…' : 'Trocar para este'}
          </button>
        </div>
      )}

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
            {isLatest && retryButton('Gerar de novo')}
          </div>
          <p className={forms.hint}>Só envie ao cliente depois que ele aceitar a amostra.</p>
        </>
      )}

      {request.isError && (
        <p className={forms.error} role="alert">
          {toProblem(request.error).detail}
        </p>
      )}
    </section>
  )
}
