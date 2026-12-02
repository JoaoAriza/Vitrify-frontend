import { useRef, useState, type ChangeEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useFormContext, useWatch } from 'react-hook-form'
import { removeMedia, uploadMedia, type Client, type MediaItem, type MediaSlot } from '../../api/clients'
import { toProblem } from '../../api/problem'
import {
  GALLERY_VIDEO_SECONDS,
  HERO_VIDEO_SECONDS,
  MEDIA_MAX_GALLERY_PHOTOS,
  MEDIA_MAX_GALLERY_VIDEOS,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  VIDEO_MAX_BYTES,
  VIDEO_TYPES,
} from '../constants'
import forms from '../../styles/forms.module.css'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

interface MediaManagerProps {
  clientId: string
  media: MediaItem[]
  /** Fundo ligado sem arquivo próprio usa a foto principal. */
  hasPhoto: boolean
  /** O backend devolve o cadastro inteiro depois de cada envio/remoção. */
  onChange: (client: Client) => void
}

const ACCEPT = [...PHOTO_TYPES, ...VIDEO_TYPES].join(',')

/** 12 345 ms → "0:12". */
function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** "Foto 1", "Foto 2", "Vídeo 1"… — a mesma numeração da vitrine. */
function numbered(gallery: MediaItem[]): Array<{ item: MediaItem; label: string }> {
  const count = { PHOTO: 0, VIDEO: 0 }
  return gallery.map((item) => {
    count[item.kind] += 1
    return { item, label: `${item.kind === 'VIDEO' ? 'Vídeo' : 'Foto'} ${count[item.kind]}` }
  })
}

/**
 * A checagem aqui (tipo, tamanho e quantos cabem) só poupa o upload: quem decide é o backend,
 * que confere os bytes do arquivo, re-encoda a foto e converte o vídeo.
 */
function checkFile(file: File, slot: MediaSlot, media: MediaItem[]): string | null {
  const video = VIDEO_TYPES.includes(file.type)
  if (!video && !PHOTO_TYPES.includes(file.type)) {
    return 'Formato não suportado. Envie foto (JPEG, PNG ou WebP) ou vídeo (MP4, MOV ou WebM).'
  }
  if (video && file.size > VIDEO_MAX_BYTES) return 'O vídeo pode ter no máximo 200 MB.'
  if (!video && file.size > PHOTO_MAX_BYTES) return 'A foto pode ter no máximo 5 MB.'
  if (slot === 'GALLERY') {
    const kind = video ? 'VIDEO' : 'PHOTO'
    const count = media.filter((m) => m.slot === 'GALLERY' && m.kind === kind).length
    if (!video && count >= MEDIA_MAX_GALLERY_PHOTOS) {
      return `A galeria já tem ${MEDIA_MAX_GALLERY_PHOTOS} fotos (o máximo). Remova uma para enviar outra.`
    }
    if (video && count >= MEDIA_MAX_GALLERY_VIDEOS) {
      return `A galeria já tem ${MEDIA_MAX_GALLERY_VIDEOS} vídeos (o máximo). Remova um para enviar outro.`
    }
  }
  return null
}

/**
 * Fundo do topo (1 foto ou vídeo) e galeria (até 8 fotos e 3 vídeos). Fica dentro do
 * formulário do cliente para ler as caixas de seleção: o que está desligado continua
 * guardado, só não entra na vitrine.
 */
export function MediaManager({ clientId, media, hasPhoto, onChange }: MediaManagerProps) {
  const { control } = useFormContext<ClientFormValues>()
  const [heroOn, photosOn, videosOn] = useWatch({
    control,
    name: ['heroMediaEnabled', 'galleryPhotosEnabled', 'galleryVideosEnabled'],
  })
  const heroInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ slot: MediaSlot; percent: number; video: boolean } | null>(null)

  const upload = useMutation({
    mutationFn: ({ slot, file }: { slot: MediaSlot; file: File }) =>
      uploadMedia(clientId, slot, file, (percent) =>
        setProgress({ slot, percent, video: VIDEO_TYPES.includes(file.type) }),
      ),
    onMutate: ({ slot, file }) => {
      setError(null)
      setProgress({ slot, percent: 0, video: VIDEO_TYPES.includes(file.type) })
    },
    onSuccess: (client) => onChange(client),
    onError: (e) => setError(toProblem(e).detail),
    onSettled: () => setProgress(null),
  })
  const removal = useMutation({
    mutationFn: (mediaId: string) => removeMedia(clientId, mediaId),
    onMutate: () => setError(null),
    onSuccess: (client) => onChange(client),
    onError: (e) => setError(toProblem(e).detail),
  })
  const busy = upload.isPending || removal.isPending

  const pick = (slot: MediaSlot) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!file) return
    const problem = checkFile(file, slot, media)
    if (problem) {
      setError(problem)
      return
    }
    upload.mutate({ slot, file })
  }

  const status = (slot: MediaSlot) => {
    if (!progress || progress.slot !== slot) return null
    const text =
      progress.percent < 100
        ? `Enviando… ${progress.percent}%`
        : progress.video
          ? 'Convertendo o vídeo… (pode levar alguns segundos)'
          : 'Processando a foto…'
    return (
      <span className={forms.hint} role="status">
        {text}
      </span>
    )
  }

  const hero = media.find((m) => m.slot === 'HERO')
  const gallery = media.filter((m) => m.slot === 'GALLERY')
  const photos = gallery.filter((m) => m.kind === 'PHOTO').length
  const videos = gallery.length - photos
  const galleryFull = photos >= MEDIA_MAX_GALLERY_PHOTOS && videos >= MEDIA_MAX_GALLERY_VIDEOS

  return (
    <>
      <section className={styles.mediaBlock} aria-label="Fundo do topo">
        <h3 className={styles.mediaBlockTitle}>
          Fundo do topo{' '}
          {!heroOn && <span className={styles.mediaOff}>· desligado (marque a caixa acima e salve)</span>}
        </h3>
        {hero ? (
          <figure className={`${styles.mediaItem} ${styles.mediaHero}`}>
            <div className={styles.mediaThumb}>
              <img src={hero.posterUrl ?? hero.url} alt={hero.kind === 'VIDEO' ? 'Capa do vídeo do fundo' : 'Foto do fundo'} />
              {hero.kind === 'VIDEO' && hero.durationMs != null && (
                <span className={styles.mediaBadge}>Vídeo · {formatDuration(hero.durationMs)}</span>
              )}
            </div>
          </figure>
        ) : (
          <div className={styles.photoEmpty}>
            {hasPhoto
              ? 'Sem arquivo: o fundo usa a foto principal.'
              : 'Sem arquivo: o topo fica como sempre (cores do tema).'}
          </div>
        )}
        <input
          ref={heroInput}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={pick('HERO')}
          aria-label="Arquivo do fundo do topo"
        />
        <div className={forms.actions}>
          <button
            type="button"
            className={forms.buttonSecondary}
            disabled={busy}
            onClick={() => heroInput.current?.click()}
          >
            {hero ? 'Trocar fundo' : 'Escolher foto ou vídeo'}
          </button>
          {hero && (
            <button
              type="button"
              className={forms.linkButton}
              disabled={busy}
              onClick={() => removal.mutate(hero.id)}
            >
              Remover fundo
            </button>
          )}
          {status('HERO')}
        </div>
        <span className={forms.hint}>
          Foto até 5 MB ou vídeo até 200 MB (MP4, MOV ou WebM). Do vídeo ficam os primeiros {HERO_VIDEO_SECONDS} s,
          sem som, em loop.
        </span>
      </section>

      <section className={styles.mediaBlock} aria-label="Galeria">
        <h3 className={styles.mediaBlockTitle}>
          Galeria{' '}
          <span className={styles.mediaOff}>
            · {photos} de {MEDIA_MAX_GALLERY_PHOTOS} fotos, {videos} de {MEDIA_MAX_GALLERY_VIDEOS} vídeos
            {!photosOn && photos > 0 && ' · fotos desligadas'}
            {!videosOn && videos > 0 && ' · vídeos desligados'}
          </span>
        </h3>
        {gallery.length > 0 && (
          <ul className={styles.mediaGrid} role="list">
            {numbered(gallery).map(({ item, label }) => {
              return (
                <li key={item.id} className={styles.mediaItem}>
                  <div className={styles.mediaThumb}>
                    <img src={item.posterUrl ?? item.url} alt={label} loading="lazy" />
                    {item.kind === 'VIDEO' && item.durationMs != null && (
                      <span className={styles.mediaBadge}>Vídeo · {formatDuration(item.durationMs)}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={forms.linkButton}
                    disabled={busy}
                    onClick={() => removal.mutate(item.id)}
                    aria-label={`Remover ${label.toLowerCase()}`}
                  >
                    Remover
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <input
          ref={galleryInput}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={pick('GALLERY')}
          aria-label="Arquivo da galeria"
        />
        <div className={forms.actions}>
          <button
            type="button"
            className={forms.buttonSecondary}
            disabled={busy || galleryFull}
            onClick={() => galleryInput.current?.click()}
          >
            Adicionar foto ou vídeo
          </button>
          {status('GALLERY')}
        </div>
        <span className={forms.hint}>
          Na ordem em que forem enviados. Fotos até 5 MB; vídeos até 200 MB, dos quais ficam os primeiros{' '}
          {GALLERY_VIDEO_SECONDS} s, sem som. Nunca use foto do Google Maps.
        </span>
      </section>

      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </>
  )
}
