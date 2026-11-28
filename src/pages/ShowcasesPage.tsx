import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { getClient } from '../api/clients'
import { toProblem } from '../api/problem'
import { generateShowcases, listShowcases, type Showcase } from '../api/showcases'
import { ClientHeader } from '../clients/ClientHeader'
import { TEMPLATES } from '../clients/constants'
import { ScaledFrame } from '../showcases/ScaledFrame'
import { VideoPanel } from '../showcases/VideoPanel'
import forms from '../styles/forms.module.css'
import { clientMeta } from '../clients/format'
import styles from './ShowcasesPage.module.css'

type Device = 'desktop' | 'mobile'

const DEVICES: Record<Device, { label: string; width: number; height: number }> = {
  desktop: { label: 'Desktop', width: 1440, height: 900 },
  mobile: { label: 'Celular', width: 390, height: 844 },
}

const VIDEO_LABELS: Record<string, string> = {
  PENDENTE: 'vídeo pendente',
  GERANDO: 'gerando vídeo',
  PRONTO: 'vídeo pronto',
  ERRO: 'erro no vídeo',
}

export function ShowcasesPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const [device, setDevice] = useState<Device>('desktop')
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null)
  const [problems, setProblems] = useState<string[]>([])

  const client = useQuery({ queryKey: ['client', id], queryFn: () => getClient(id) })
  const showcases = useQuery({
    queryKey: ['showcases', id],
    queryFn: () => listShowcases(id),
    // Vídeo na fila ou gerando (leva minutos): atualiza sozinho até terminar.
    refetchInterval: (query) =>
      query.state.data?.some((s) => s.videoStatus === 'PENDENTE' || s.videoStatus === 'GERANDO') ? 5000 : false,
  })

  const generation = useMutation({
    mutationFn: () => generateShowcases(id),
    onMutate: () => setProblems([]),
    onSuccess: async (result) => {
      setProblems(result.problems)
      setSelectedVersion(null) // mostra a versão nova
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['showcases', id] }),
        queryClient.invalidateQueries({ queryKey: ['client', id] }),
        queryClient.invalidateQueries({ queryKey: ['clients'] }),
      ])
    },
  })

  if (client.isPending) return <p className={forms.hint}>Carregando…</p>
  if (client.isError) {
    return (
      <section>
        <ClientHeader title="Cliente" clientId={id} />
        <p className={forms.alert} role="alert">
          {toProblem(client.error).detail}
        </p>
      </section>
    )
  }

  const all = showcases.data ?? []
  const versions = [...new Set(all.map((s) => s.version))]
  const version = selectedVersion ?? versions[0]
  const current = all.filter((s) => s.version === version)

  return (
    <section>
      <ClientHeader title={client.data.businessName} meta={clientMeta(client.data)} clientId={id} />

      <div className={styles.toolbar}>
        <div className={forms.actions}>
          <button
            type="button"
            className={forms.button}
            onClick={() => generation.mutate()}
            disabled={generation.isPending}
          >
            {generation.isPending ? 'Gerando…' : versions.length ? 'Gerar nova versão' : 'Gerar vitrines'}
          </button>
          {generation.isPending && (
            <span className={forms.hint} role="status">
              Gerando os 3 modelos e as imagens — leva alguns segundos.
            </span>
          )}
        </div>

        {versions.length > 0 && (
          <div className={styles.controls}>
            {versions.length > 1 && (
              <label className={styles.inline}>
                Versão
                <select
                  className={forms.input}
                  value={version}
                  onChange={(e) => setSelectedVersion(Number(e.target.value))}
                >
                  {versions.map((v, i) => (
                    <option key={v} value={v}>
                      v{v}
                      {i === 0 ? ' (atual)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className={styles.segmented} role="group" aria-label="Tamanho da prévia">
              {(Object.keys(DEVICES) as Device[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={device === d}
                  className={device === d ? styles.segmentActive : styles.segment}
                  onClick={() => setDevice(d)}
                >
                  {DEVICES[d].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {generation.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(generation.error).detail}
        </p>
      )}
      {problems.map((problem) => (
        <p key={problem} className={forms.warning} role="status">
          As vitrines foram geradas, mas as imagens não: {problem}
        </p>
      ))}

      {showcases.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(showcases.error).detail}
        </p>
      )}

      {showcases.isSuccess && all.length === 0 && !generation.isPending && (
        <div className={styles.empty}>
          <p>
            Nenhuma vitrine ainda. “Gerar vitrines” cria os 3 modelos (clássico, moderno e minimal) com os dados, o
            tema e a foto do cadastro, mais os PNGs para mandar no WhatsApp.
          </p>
        </div>
      )}

      {current.length > 0 && (
        <div className={styles.grid}>
          {current.map((showcase) => (
            <ShowcaseCard key={showcase.id} showcase={showcase} device={device} isLatest={version === versions[0]} />
          ))}
        </div>
      )}
    </section>
  )
}

function ShowcaseCard({ showcase, device, isLatest }: { showcase: Showcase; device: Device; isLatest: boolean }) {
  const template = TEMPLATES.find((t) => t.code === showcase.templateCode)
  const size = DEVICES[device]
  const pngUrl = device === 'desktop' ? showcase.pngDesktopUrl : showcase.pngMobileUrl

  return (
    <article className={styles.card}>
      <header className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{template?.label ?? showcase.templateCode}</h2>
        {showcase.videoStatus && (
          <span className={styles.badge} title="O vídeo é gerado só do modelo preferido">
            {VIDEO_LABELS[showcase.videoStatus]}
          </span>
        )}
      </header>
      <p className={styles.cardHint}>{template?.hint}</p>

      <a
        className={styles.previewLink}
        href={showcase.previewUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Abrir a vitrine ${template?.label ?? ''} em nova aba`}
      >
        <ScaledFrame
          src={showcase.previewUrl}
          title={`Prévia ${template?.label ?? ''} (${size.label})`}
          width={size.width}
          height={size.height}
        />
      </a>

      <div className={styles.cardActions}>
        <a className={forms.buttonSecondary} href={showcase.previewUrl} target="_blank" rel="noopener noreferrer">
          Abrir
        </a>
        <a className={forms.buttonSecondary} href={pngUrl} target="_blank" rel="noopener noreferrer">
          PNG {size.label.toLowerCase()}
        </a>
        <a className={forms.buttonSecondary} href={showcase.zipUrl} download>
          ZIP
        </a>
      </div>
      {!showcase.pngReady && <span className={forms.hint}>A imagem é gerada ao abrir o PNG.</span>}
      {showcase.videoStatus && <VideoPanel showcase={showcase} isLatest={isLatest} />}
    </article>
  )
}
