import { useId, useRef, useState, type ChangeEvent } from 'react'
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '../constants'
import forms from '../../styles/forms.module.css'
import styles from './ClientForm.module.css'

interface PhotoFieldProps {
  /** URL da foto atual (do servidor ou um blob: local), ou null. */
  previewUrl: string | null
  onSelect: (file: File) => void
  onRemove: () => void
  busy?: boolean
  /** Erro vindo do servidor (ex.: arquivo corrompido). */
  error?: string | null
}

/**
 * Foto opcional. A checagem aqui (tipo e 5 MB) só poupa o upload — quem decide é o backend,
 * que confere os magic bytes e re-encoda (o tipo informado pelo navegador não prova nada).
 */
export function PhotoField({ previewUrl, onSelect, onRemove, busy, error }: PhotoFieldProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      setLocalError('Formato não suportado. Envie JPEG, PNG ou WebP.')
      return
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setLocalError('A foto pode ter no máximo 5 MB.')
      return
    }
    setLocalError(null)
    onSelect(file)
  }

  const message = localError ?? error

  return (
    <div className={styles.photo}>
      {previewUrl ? (
        <img className={styles.photoPreview} src={previewUrl} alt="Foto do estabelecimento" />
      ) : (
        <div className={styles.photoEmpty}>Sem foto — a vitrine usa um fundo com as cores do tema.</div>
      )}

      <div className={forms.form}>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={PHOTO_TYPES.join(',')}
          hidden
          onChange={handleChange}
          aria-label="Arquivo da foto"
        />
        <div className={forms.actions}>
          <button
            type="button"
            className={forms.buttonSecondary}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? 'Enviando…' : previewUrl ? 'Trocar foto' : 'Escolher foto'}
          </button>
          {previewUrl && (
            <button type="button" className={forms.linkButton} disabled={busy} onClick={onRemove}>
              Remover foto
            </button>
          )}
        </div>
        <span className={forms.hint}>
          JPEG, PNG ou WebP, até 5 MB. A foto é reduzida para 1920 px e os metadados (EXIF, GPS) são descartados.
          Nunca use foto do Google Maps.
        </span>
        {message && (
          <span className={forms.error} role="alert">
            {message}
          </span>
        )}
      </div>
    </div>
  )
}
