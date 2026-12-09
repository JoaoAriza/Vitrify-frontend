import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { undoContact, type SentContact } from '../api/contacts'
import { toProblem } from '../api/problem'
import forms from '../styles/forms.module.css'
import { FollowUpCopy } from './FollowUp'
import { formatTime } from './format'
import styles from './Contact.module.css'

export interface SentState {
  sent: SentContact
  /** A imagem foi para a área de transferência (só no primeiro contato com imagem). */
  copied: boolean
  /** A aba do WhatsApp abriu; se não, mostramos o link. */
  tabOpened: boolean
}

interface SentNoticeProps {
  state: SentState
  onUndone: () => void
  onDismiss: () => void
}

const SENT_TITLES: Record<SentContact['kind'], string> = {
  AMOSTRA: 'Primeiro contato registrado',
  TEXTO: 'Conversa registrada',
  VIDEO: 'Envio do vídeo registrado',
  PROPOSTA: 'Proposta registrada',
}

function secondsLeft(undoUntil: string): number {
  return Math.max(0, Math.ceil((new Date(undoUntil).getTime() - Date.now()) / 1000))
}

/** "Enviado" + desfazer por 10 s (HANDOFF §4.5): depois disso o envio conta. */
export function SentNotice({ state, onUndone, onDismiss }: SentNoticeProps) {
  const { sent, copied, tabOpened } = state
  const [left, setLeft] = useState(() => secondsLeft(sent.undoUntil))

  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsLeft(sent.undoUntil)), 250)
    return () => clearInterval(timer)
  }, [sent.undoUntil])

  const undo = useMutation({ mutationFn: () => undoContact(sent.contactId), onSuccess: onUndone })

  return (
    <div className={styles.sent} role="status">
      <p className={styles.sentTitle}>
        {SENT_TITLES[sent.kind]} às {formatTime(sent.sentAt)}.
      </p>
      {sent.kind === 'AMOSTRA' && sent.firstContactMode === 'TEXTO' && (
        <p>
          No WhatsApp, é só enviar o texto. Se ele disser que sim, registre “amostra aceita” na aba Histórico dele e
          mande o vídeo.
        </p>
      )}
      {sent.kind === 'AMOSTRA' && sent.firstContactMode === 'IMAGEM' && (
        <p>
          {copied
            ? 'A imagem da amostra está copiada: no WhatsApp, envie o texto e cole a imagem com Ctrl+V.'
            : 'Não deu para copiar a imagem automaticamente — use “Baixar PNG” e anexe na conversa.'}
        </p>
      )}
      {sent.kind === 'AMOSTRA' && sent.firstContactMode === 'VIDEO' && (
        <p>
          O vídeo do site foi baixado: no WhatsApp, envie o texto e anexe o vídeo (clipe › Fotos e vídeos).
          {sent.videoUrl && (
            <>
              {' '}
              Não baixou?{' '}
              <a href={sent.videoUrl} download>
                Baixar o vídeo de novo
              </a>
            </>
          )}
        </p>
      )}
      {sent.kind === 'VIDEO' && (
        <p>O vídeo (envio.mp4) foi baixado: no WhatsApp, envie o texto e anexe o vídeo.</p>
      )}
      {sent.followUp && sent.kind !== 'TEXTO' && (
        <FollowUpCopy
          text={sent.followUp}
          after={sent.kind === 'VIDEO' || sent.firstContactMode === 'VIDEO' ? 'vídeo' : 'imagem'}
        />
      )}
      {!tabOpened && (
        <p>
          O navegador bloqueou a aba nova.{' '}
          <a href={sent.url} target="_blank" rel="noopener noreferrer">
            Abrir o WhatsApp
          </a>
        </p>
      )}
      <div className={forms.actions}>
        {left > 0 ? (
          <button type="button" className={forms.buttonSecondary} onClick={() => undo.mutate()} disabled={undo.isPending}>
            Desfazer ({left} s)
          </button>
        ) : (
          <span className={forms.hint}>O prazo para desfazer acabou: o envio conta.</span>
        )}
        <button type="button" className={forms.linkButton} onClick={onDismiss}>
          Fechar
        </button>
      </div>
      {undo.isError && (
        <p className={forms.error} role="alert">
          {toProblem(undo.error).detail}
        </p>
      )}
    </div>
  )
}
