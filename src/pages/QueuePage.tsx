import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toProblem } from '../api/problem'
import {
  generateQueue,
  moveQueueItem,
  openQueueItem,
  pauseQueue,
  pinToQueue,
  QUEUE_KEY,
  replaceQueueItem,
  resumeQueue,
  skipQueueItem,
  startQueue,
  type QueueItem,
  type QueueToday,
} from '../api/queue'
import type { FirstContactMode } from '../api/settings'
import { LOCALE_LABELS } from '../clients/constants'
import { DeadSiteNote } from '../contact/DeadSiteNote'
import { MissingHoursNote } from '../contact/MissingHoursNote'
import { FollowUpPreview } from '../contact/FollowUp'
import { formatTime } from '../contact/format'
import { openFirstContact } from '../contact/sendFlow'
import { SentNotice, type SentState } from '../contact/SentNotice'
import { formatQueueDate, QUEUE_STATUS_LABELS, queueStatusText, reasonLabel, windowLabel } from '../queue/format'
import { notificationsSupported, useNow, useQueueToday } from '../queue/useQueueToday'
import forms from '../styles/forms.module.css'
import styles from '../queue/Queue.module.css'

/** O que o clique faz, em cada jeito do primeiro contato (Configurações). */
const SEND_HINTS: Record<FirstContactMode, string> = {
  IMAGEM: 'Copia a imagem e abre o WhatsApp Web já na conversa, com o texto: envie o texto e cole a imagem (Ctrl+V).',
  TEXTO: 'Abre o WhatsApp Web já na conversa, com o texto: é só enviar. Se ele disser que sim, mande o vídeo.',
  VIDEO: 'Baixa o vídeo e abre o WhatsApp Web já na conversa, com o texto: envie o texto e anexe o vídeo baixado.',
}

const SUMMARY_LABELS: Record<FirstContactMode, string> = {
  IMAGEM: 'Mensagem e amostra',
  TEXTO: 'Mensagem',
  VIDEO: 'Mensagem e vídeo',
}

/**
 * Fila do dia (HANDOFF §4.9): o sistema escolhe e libera um por vez; eu reviso (pular,
 * substituir, fixar, reordenar), inicio o dia e envio com um clique.
 */
export function QueuePage() {
  const queryClient = useQueryClient()
  const today = useQueueToday()
  const now = useNow()
  const [sent, setSent] = useState<SentState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | null>(() =>
    notificationsSupported() ? Notification.permission : null,
  )

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: QUEUE_KEY }),
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
    ])

  const action = useMutation({
    mutationFn: (run: () => Promise<QueueToday>) => run(),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      queryClient.setQueryData(QUEUE_KEY, data)
      queryClient.invalidateQueries({ queryKey: ['clients'] })
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  const send = useMutation({
    mutationFn: (item: QueueItem) =>
      openFirstContact({ pngUrl: item.pngUrl, businessName: item.businessName }, () => openQueueItem(item.id)),
    onMutate: () => setError(null),
    onSuccess: (state) => {
      setSent(state)
      refresh()
    },
    onError: (e) => {
      setError(toProblem(e).detail)
      refresh()
    },
  })

  const pin = useMutation({
    mutationFn: (clientId: string) => pinToQueue(clientId),
    onMutate: () => setError(null),
    onSuccess: refresh,
    onError: (e) => setError(toProblem(e).detail),
  })

  if (today.isPending) return <p className={forms.hint}>Carregando…</p>
  if (today.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(today.error).detail}
      </p>
    )
  }

  const q = today.data
  const released = q.items.find((item) => item.status === 'LIBERADO')
  const waiting = q.items.filter((item) => item.status === 'NA_FILA')
  const done = q.items.filter((item) => item.status === 'ENVIADO')
  const skipped = q.items.filter((item) => item.status === 'PULADO')
  const paused = q.status === 'PAUSADA'
  const busy = action.isPending || send.isPending
  // Intervalo mínimo correndo, limite por hora ou limite do dia atingido: o backend recusaria de qualquer jeito.
  const waitingForSlot = q.nextAllowedAt !== null || q.sentToday >= q.dailyCap

  const askPermission = async () => setPermission(await Notification.requestPermission())

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Fila do dia</h1>
          <p className={forms.hint}>
            {formatQueueDate(q.date)}
            {q.status && ` · ${QUEUE_STATUS_LABELS[q.status]}`}
          </p>
        </div>
        <p className={styles.counterBig} role="status">
          Enviados hoje{' '}
          <strong>
            {q.sentToday}/{q.dailyCap}
          </strong>{' '}
          · {queueStatusText(q, now)}
        </p>
      </header>

      {q.brakeActive && (
        <p className={forms.warning} role="alert">
          {q.brakeReason} (limite configurado: {q.configuredCap}; hoje: {q.dailyCap}.)
        </p>
      )}
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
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

      <div className={styles.controls}>
        {q.status === null && (
          <button type="button" className={forms.button} disabled={busy} onClick={() => action.mutate(generateQueue)}>
            Gerar agora
          </button>
        )}
        {q.status === 'GERADA' && (
          <button type="button" className={forms.button} disabled={busy} onClick={() => action.mutate(startQueue)}>
            Iniciar dia
          </button>
        )}
        {q.status === 'EM_ANDAMENTO' && (
          <button type="button" className={forms.buttonSecondary} disabled={busy} onClick={() => action.mutate(pauseQueue)}>
            Pausar envios de hoje
          </button>
        )}
        {paused && (
          <button type="button" className={forms.button} disabled={busy} onClick={() => action.mutate(resumeQueue)}>
            Retomar
          </button>
        )}
        {(q.status === 'GERADA' || q.status === 'EM_ANDAMENTO') && (
          <button type="button" className={forms.buttonGhost} disabled={busy} onClick={() => action.mutate(generateQueue)}>
            Completar fila
          </button>
        )}
        {permission !== null && permission !== 'granted' && (
          <button type="button" className={forms.linkButton} onClick={askPermission} disabled={permission === 'denied'}>
            {permission === 'denied' ? 'Notificações bloqueadas no navegador' : 'Ativar notificações'}
          </button>
        )}
      </div>

      {q.status === null && (
        <div className={styles.empty}>
          <p>
            A fila de hoje é gerada às {q.generatesAt.slice(0, 5)} ({q.ownerTimeZone}) — ou agora, se preferir.
          </p>
        </div>
      )}

      {released && (
        <section className={styles.released} aria-labelledby="released-title">
          <h2 id="released-title" className={styles.panelTitle}>
            Agora: {released.businessName}
          </h2>
          <ItemSummary item={released} ownerTimeZone={q.ownerTimeZone} now={now} />
          <Compose item={released} />
          <div className={forms.actions}>
            <button
              type="button"
              className={forms.button}
              disabled={busy || paused || released.blockers.length > 0}
              onClick={() => send.mutate(released)}
            >
              {send.isPending ? 'Abrindo…' : 'Abrir WhatsApp'}
            </button>
            <button
              type="button"
              className={forms.buttonSecondary}
              disabled={busy}
              onClick={() => action.mutate(() => skipQueueItem(released.id))}
            >
              Pular
            </button>
            <span className={forms.hint}>
              {SEND_HINTS[released.firstContactMode ?? 'IMAGEM']}
            </span>
          </div>
        </section>
      )}

      {q.status !== null && (
        <section className={styles.panel} aria-labelledby="waiting-title">
          <h2 id="waiting-title" className={styles.panelTitle}>
            Na fila ({waiting.length})
          </h2>
          {waiting.length === 0 ? (
            <p className={forms.hint}>Ninguém esperando. “Completar fila” puxa mais gente do pool, se houver vaga.</p>
          ) : (
            <ol className={styles.list}>
              {waiting.map((item, index) => (
                <li key={item.id} className={styles.row}>
                  <span className={styles.position}>{index + 1}</span>
                  <div className={styles.rowMain}>
                    <ItemSummary item={item} ownerTimeZone={q.ownerTimeZone} now={now} withTitle />
                    <details className={styles.details}>
                      <summary>{SUMMARY_LABELS[item.firstContactMode ?? 'IMAGEM']}</summary>
                      <Compose item={item} />
                    </details>
                  </div>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Subir ${item.businessName}`}
                      disabled={busy || index === 0}
                      onClick={() => action.mutate(() => moveQueueItem(item.id, index))}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Descer ${item.businessName}`}
                      disabled={busy || index === waiting.length - 1}
                      onClick={() => action.mutate(() => moveQueueItem(item.id, index + 2))}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={busy || paused || waitingForSlot || !item.windowOpen || item.blockers.length > 0}
                      title="Fura a ordem de liberação; os limites e o intervalo continuam valendo"
                      onClick={() => send.mutate(item)}
                    >
                      Enviar agora
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={busy}
                      onClick={() => action.mutate(() => replaceQueueItem(item.id))}
                    >
                      Substituir
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={busy}
                      onClick={() => action.mutate(() => skipQueueItem(item.id))}
                    >
                      Pular
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {done.length > 0 && (
        <section className={styles.panel} aria-labelledby="done-title">
          <h2 id="done-title" className={styles.panelTitle}>
            Enviados hoje ({done.length})
          </h2>
          <ul className={styles.list}>
            {done.map((item) => (
              <li key={item.id} className={styles.done}>
                <Link to={`/clientes/${item.clientId}/contato`}>{item.businessName}</Link>
                <span className={forms.hint}>
                  {item.city} · {item.sentAt && formatTime(item.sentAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {skipped.length > 0 && (
        <section className={styles.panel} aria-labelledby="skipped-title">
          <h2 id="skipped-title" className={styles.panelTitle}>
            Fora da fila hoje ({skipped.length})
          </h2>
          <ul className={styles.list}>
            {skipped.map((item) => (
              <li key={item.id} className={styles.done}>
                <Link to={`/clientes/${item.clientId}/contato`}>{item.businessName}</Link>
                <span className={forms.hint}>{item.skipReason}</span>
                <button
                  type="button"
                  className={forms.linkButton}
                  disabled={pin.isPending}
                  onClick={() => pin.mutate(item.clientId)}
                >
                  Voltar para a fila
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {q.review.length > 0 && (
        <section className={styles.panel} aria-labelledby="review-title">
          <h2 id="review-title" className={styles.panelTitle}>
            Revisar ({q.review.length})
          </h2>
          <p className={forms.hint}>
            Adiados 3 vezes: saíram da seleção automática. Confira o cadastro e a janela — só voltam se você fixar.
          </p>
          <ul className={styles.list}>
            {q.review.map((r) => (
              <li key={r.clientId} className={styles.done}>
                <Link to={`/clientes/${r.clientId}/contato`}>{r.businessName}</Link>
                <span className={forms.hint}>
                  {r.category} · {r.city} · adiado {r.postponeCount}×
                </span>
                <button
                  type="button"
                  className={forms.linkButton}
                  disabled={pin.isPending}
                  onClick={() => pin.mutate(r.clientId)}
                >
                  Fixar hoje
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}

function ItemSummary({
  item,
  ownerTimeZone,
  now,
  withTitle = false,
}: {
  item: QueueItem
  ownerTimeZone: string
  now: number
  withTitle?: boolean
}) {
  const chipClass =
    item.reason === 'ADIADO' ? `${styles.chip} ${styles.chipPostponed}` : item.reason === 'FIXADO' ? `${styles.chip} ${styles.chipPinned}` : styles.chip
  return (
    <>
      {withTitle && (
        <div className={styles.rowTitle}>
          <Link to={`/clientes/${item.clientId}/contato`}>{item.businessName}</Link>
          <span className={chipClass}>{reasonLabel(item)}</span>
        </div>
      )}
      <span className={forms.hint}>
        {item.category} · {item.city} · {LOCALE_LABELS[item.locale] ?? item.locale} ·{' '}
        <span className={item.windowOpen ? styles.open : undefined}>{windowLabel(item, ownerTimeZone, new Date(now))}</span>
        {item.clientTimeZone !== ownerTimeZone && ` (fuso dele: ${item.clientTimeZone})`}
        {!item.openingHours && ' · sem horário no cadastro: janela padrão'}
      </span>
      {item.blockers.length > 0 && (
        <ul className={styles.blockers} aria-label={`O que impede o envio para ${item.businessName}`}>
          {item.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
    </>
  )
}

function Compose({ item }: { item: QueueItem }) {
  return (
    <div className={styles.compose}>
      <div className={styles.composeText}>
        {item.deadSite && <DeadSiteNote site={item.deadSite} mapsUri={item.googleMapsUri} />}
        {item.googleHoursMissing && <MissingHoursNote mapsUri={item.googleMapsUri} />}
        <p className={styles.messageText}>{item.message ?? '—'}</p>
        <FollowUpPreview text={item.followUp} after={item.firstContactMode === 'VIDEO' ? 'vídeo' : 'imagem'} />
      </div>
      {item.firstContactMode === 'VIDEO' && (
        <figure style={{ margin: 0 }}>
          {item.videoUrl ? (
            <video
              src={item.videoUrl}
              poster={item.videoPosterUrl ?? undefined}
              controls
              preload="none"
              className={styles.sampleVideo}
              aria-label={`Vídeo de ${item.businessName}`}
            />
          ) : (
            <p className={forms.hint}>Vídeo sendo gerado…</p>
          )}
          {item.videoUrl && (
            <figcaption className={forms.hint}>
              <a href={item.videoUrl} download>
                Baixar vídeo
              </a>
            </figcaption>
          )}
        </figure>
      )}
      {item.pngUrl && (
        <figure style={{ margin: 0 }}>
          <img src={item.pngUrl} alt={`Amostra de ${item.businessName}`} className={styles.sampleImage} loading="lazy" />
          <figcaption className={forms.hint}>
            <a href={item.pngUrl} download>
              Baixar PNG
            </a>
          </figcaption>
        </figure>
      )}
    </div>
  )
}
