import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { fetchContactPreview } from '../api/contacts'
import { toProblem } from '../api/problem'
import { openQueueItem, pinToQueue, QUEUE_KEY } from '../api/queue'
import { LOCALE_LABELS, TEMPLATES } from '../clients/constants'
import forms from '../styles/forms.module.css'
import { DeadSiteNote } from './DeadSiteNote'
import { MissingHoursNote } from './MissingHoursNote'
import { FollowUpPreview } from './FollowUp'
import type { SentState } from './SentNotice'
import { openFirstContact } from './sendFlow'
import styles from './Contact.module.css'

interface FirstContactPanelProps {
  clientId: string
  /** Dá nome ao vídeo baixado (primeiro contato com vídeo). */
  businessName: string
  onSent: (state: SentState) => void
}

/**
 * Primeiro contato (HANDOFF §4.5/§4.9). Só sai pela Fila do dia: "Enviar agora" fixa o
 * cliente na fila de hoje e abre o item, passando pela mesma trava (limite, intervalo,
 * janelas, não contatar, já contatado). A tela só mostra os motivos; o backend decide.
 */
export function FirstContactPanel({ clientId, businessName, onSent }: FirstContactPanelProps) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [pinned, setPinned] = useState(false)

  const preview = useQuery({
    queryKey: ['contact-preview', clientId, 'AMOSTRA'],
    queryFn: () => fetchContactPreview(clientId, 'AMOSTRA'),
    // Esperando intervalo ou janela: atualiza sozinho até liberar.
    refetchInterval: (query) =>
      query.state.data?.nextAllowedAt || query.state.data?.windowOpensAt ? 15_000 : false,
  })

  const send = useMutation({
    mutationFn: () =>
      openFirstContact(
        {
          pngUrl: preview.data?.firstContactMode === 'IMAGEM' ? (preview.data.showcase?.pngUrl ?? null) : null,
          businessName,
        },
        async () => {
          const item = await pinToQueue(clientId)
          return openQueueItem(item.id)
        },
      ),
    onMutate: () => setError(null),
    onSuccess: (state) => {
      queryClient.invalidateQueries({ queryKey: QUEUE_KEY })
      onSent(state)
    },
    onError: (e) => {
      // Pode ter ficado fixado na fila mesmo sem sair (fora da janela, intervalo).
      queryClient.invalidateQueries({ queryKey: QUEUE_KEY })
      setError(toProblem(e).detail)
    },
  })

  const pin = useMutation({
    mutationFn: () => pinToQueue(clientId),
    onMutate: () => {
      setError(null)
      setPinned(false)
    },
    onSuccess: () => {
      setPinned(true)
      queryClient.invalidateQueries({ queryKey: QUEUE_KEY })
      queryClient.invalidateQueries({ queryKey: ['client', clientId] })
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
  const mode = p.firstContactMode ?? 'IMAGEM'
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

      {p.brakeReason && (
        <p className={forms.warning} role="alert">
          {p.brakeReason}
        </p>
      )}

      {p.blockers.length > 0 && (
        <ul className={styles.blockers} aria-label="O que impede o envio">
          {p.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      {p.deadSite && <DeadSiteNote site={p.deadSite} mapsUri={p.googleMapsUri} />}
      {p.googleHoursMissing && <MissingHoursNote mapsUri={p.googleMapsUri} />}

      <div className={styles.compose}>
        <div className={styles.message}>
          <span className={forms.label}>
            Mensagem · {LOCALE_LABELS[p.locale] ?? p.locale}
            {p.templateName && <span className={forms.hint}> · template “{p.templateName}”</span>}
          </span>
          <p className={styles.messageText}>{p.message ?? '—'}</p>
          <FollowUpPreview text={p.followUp} after={mode === 'VIDEO' ? 'vídeo' : 'imagem'} />
        </div>

        {p.showcase && mode === 'IMAGEM' && (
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
        {p.showcase && mode === 'VIDEO' && (
          <figure className={styles.sample}>
            {p.showcase.videoUrl ? (
              <video
                src={p.showcase.videoUrl}
                poster={p.showcase.videoPosterUrl ?? undefined}
                controls
                preload="none"
                className={styles.sampleVideo}
                aria-label="Vídeo que vai junto"
              />
            ) : (
              <p className={forms.hint}>O vídeo aparece aqui quando ficar pronto.</p>
            )}
            <figcaption className={forms.hint}>
              {template?.label ?? p.showcase.templateCode} · v{p.showcase.version}
              {p.showcase.videoUrl && (
                <>
                  {' · '}
                  <a href={p.showcase.videoUrl} download>
                    Baixar vídeo
                  </a>
                </>
              )}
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
        <button
          type="button"
          className={forms.buttonSecondary}
          disabled={pin.isPending || send.isPending}
          onClick={() => pin.mutate()}
        >
          Fixar na fila de hoje
        </button>
      </div>
      <p className={forms.hint}>
        {mode === 'TEXTO' &&
          '“Enviar agora” abre o WhatsApp Web já na conversa, com o texto: é só enviar. Se ele disser que sim, mande o vídeo.'}
        {mode === 'IMAGEM' && (
          <>
            “Enviar agora” copia a imagem e abre o WhatsApp Web já na conversa, com o texto: envie o texto e cole a imagem
            (Ctrl+V){p.followUp && '; depois, copie aqui a frase de benefícios e envie também'}.
          </>
        )}
        {mode === 'VIDEO' && (
          <>
            “Enviar agora” baixa o vídeo e abre o WhatsApp Web já na conversa, com o texto: envie o texto e anexe o vídeo
            {p.followUp && '; depois, copie aqui a frase de benefícios e envie também'}.
          </>
        )}{' '}
        Fora da janela, fixe: ele é liberado na <Link to="/fila">Fila do dia</Link> quando a janela abrir.
      </p>

      {pinned && (
        <p className={forms.success} role="status">
          Fixado no topo da <Link to="/fila">Fila do dia</Link>.
        </p>
      )}
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
