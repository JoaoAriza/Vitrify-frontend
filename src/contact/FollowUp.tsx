import { useState } from 'react'
import forms from '../styles/forms.module.css'
import { copyTextToClipboard } from './whatsapp'
import styles from './Contact.module.css'

/** "depois da imagem" (primeiro contato) ou "depois do vídeo". */
export type FollowUpAfter = 'imagem' | 'vídeo'

function afterLabel(after: FollowUpAfter): string {
  return after === 'imagem' ? 'Depois da imagem' : 'Depois do vídeo'
}

/** Prévia da frase de benefícios, abaixo da mensagem principal. Sem template, não aparece. */
export function FollowUpPreview({ text, after }: { text: string | null | undefined; after: FollowUpAfter }) {
  if (!text) return null
  return (
    <div className={styles.followUp}>
      <span className={forms.label}>{afterLabel(after)} · frase de benefícios</span>
      <p className={styles.messageText}>{text}</p>
    </div>
  )
}

/**
 * Depois de enviar o texto e a mídia: copiar a frase de benefícios e colar no WhatsApp.
 * Copia sob demanda (e não junto com a imagem) porque a área de transferência só guarda uma
 * coisa: a imagem precisa estar lá primeiro.
 */
export function FollowUpCopy({ text, after }: { text: string; after: FollowUpAfter }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await copyTextToClipboard(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className={styles.followUp}>
      <p>
        {afterLabel(after)}: volte aqui, copie a frase de benefícios e envie na mesma conversa.
      </p>
      <p className={styles.messageText}>{text}</p>
      <div className={forms.actions}>
        <button type="button" className={forms.buttonSecondary} onClick={copy}>
          Copiar frase de benefícios
        </button>
        {state === 'copied' && <span className={forms.hint}>Frase copiada: cole no WhatsApp com Ctrl+V.</span>}
        {state === 'failed' && (
          <span className={forms.error}>Não deu para copiar automaticamente: selecione o texto acima.</span>
        )}
      </div>
    </div>
  )
}
