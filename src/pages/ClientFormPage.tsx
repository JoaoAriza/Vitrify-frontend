import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useParams } from 'react-router'
import {
  createClient,
  deleteClient,
  fetchGoogleDetails,
  findClientOnWeb,
  getClient,
  photoUrl,
  removePhoto,
  updateClient,
  uploadPhoto,
  type Client,
  type ClientPayload,
} from '../api/clients'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import { clientMeta } from '../clients/format'
import { ClientForm } from '../clients/form/ClientForm'
import { clientToForm, emptyClientForm } from '../clients/form/formModel'
import { MediaManager } from '../clients/form/MediaManager'
import { PhotoField } from '../clients/form/PhotoField'
import forms from '../styles/forms.module.css'
import { ClientHeader } from '../clients/ClientHeader'

/** Mensagem que sobrevive à navegação de "novo" para "editar". */
interface LocationState {
  notice?: string
  photoError?: string
}

export function ClientFormPage() {
  const { id } = useParams()
  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })

  if (countries.isPending) return <p className={forms.hint}>Carregando…</p>
  if (countries.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(countries.error).detail}
      </p>
    )
  }
  return id ? <EditClient id={id} countries={countries.data} /> : <NewClient countries={countries.data} />
}

type Countries = Awaited<ReturnType<typeof fetchCountries>>

function NewClient({ countries }: { countries: Countries }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Foto escolhida antes de o cliente existir: sobe logo depois do cadastro.
  const [pendingPhoto, setPendingPhoto] = useState<{ file: File; url: string } | null>(null)

  // Libera a URL blob: da prévia anterior (e a última, ao sair da página).
  useEffect(() => {
    if (!pendingPhoto) return
    return () => URL.revokeObjectURL(pendingPhoto.url)
  }, [pendingPhoto])

  const submit = async (payload: ClientPayload) => {
    const created = await createClient(payload)
    const state: LocationState = { notice: 'Cliente cadastrado.' }
    if (pendingPhoto) {
      try {
        await uploadPhoto(created.id, pendingPhoto.file)
      } catch (error) {
        state.photoError = `O cadastro foi salvo, mas a foto não: ${toProblem(error).detail}`
      }
    }
    await queryClient.invalidateQueries({ queryKey: ['clients'] })
    navigate(`/clientes/${created.id}`, { replace: true, state })
  }

  return (
    <section>
      <ClientHeader title="Novo cliente" />
      <ClientForm
        defaultValues={emptyClientForm()}
        countries={countries}
        onSubmit={submit}
        submitLabel="Cadastrar cliente"
        photo={
          <PhotoField
            previewUrl={pendingPhoto?.url ?? null}
            onSelect={(file) => setPendingPhoto({ file, url: URL.createObjectURL(file) })}
            onRemove={() => setPendingPhoto(null)}
          />
        }
        media={<p className={forms.hint}>Salve o cadastro para enviar as fotos e os vídeos.</p>}
      />
    </section>
  )
}

function EditClient({ id, countries }: { id: string; countries: Countries }) {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const navState = (location.state ?? {}) as LocationState
  const [notice, setNotice] = useState<string | null>(navState.notice ?? null)
  const [photoError, setPhotoError] = useState<string | null>(navState.photoError ?? null)
  // Muda só quando o formulário é salvo. Não dá para usar updatedAt: a foto também muda o
  // updatedAt, e remontar o formulário nessa hora apagaria edições ainda não salvas.
  const [formVersion, setFormVersion] = useState(0)

  const client = useQuery({ queryKey: ['client', id], queryFn: () => getClient(id) })

  const setClient = (updated: Client) => {
    queryClient.setQueryData(['client', id], updated)
    queryClient.invalidateQueries({ queryKey: ['clients'] })
  }

  const photoUpload = useMutation({
    mutationFn: (file: File) => uploadPhoto(id, file),
    onMutate: () => setPhotoError(null),
    onSuccess: setClient,
    onError: (error) => setPhotoError(toProblem(error).detail),
  })
  const photoRemoval = useMutation({
    mutationFn: () => removePhoto(id),
    onSuccess: setClient,
    onError: (error) => setPhotoError(toProblem(error).detail),
  })
  const removal = useMutation({
    mutationFn: () => deleteClient(id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ['client', id] })
      await queryClient.invalidateQueries({ queryKey: ['clients'] })
      navigate('/clientes', { replace: true })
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

  const data = client.data
  const submit = async (payload: ClientPayload) => {
    setClient(await updateClient(id, payload))
    setNotice('Alterações salvas.')
    setFormVersion((v) => v + 1)
  }

  const fetchAmenities = async () => {
    const { client: updated, amenities } = await fetchGoogleDetails(id)
    setClient(updated)
    return amenities
  }

  const confirmDelete = () => {
    if (window.confirm(`Excluir o cadastro de "${data.businessName}"? A foto e o histórico também são apagados.`)) {
      removal.mutate()
    }
  }

  return (
    <section>
      <ClientHeader title={data.businessName} meta={clientMeta(data)} clientId={id} />
      <ClientForm
        // Remonta com os valores salvos: o formulário volta a "limpo" depois de salvar.
        key={formVersion}
        defaultValues={clientToForm(data)}
        countries={countries}
        onSubmit={submit}
        submitLabel="Salvar alterações"
        notice={notice}
        google={
          data.googleRating != null
            ? { rating: data.googleRating, count: data.googleRatingCount, mapsUri: data.googleMapsUri }
            : null
        }
        fetchAmenities={data.placeId ? fetchAmenities : undefined}
        findOnWeb={() => findClientOnWeb(id)}
        photo={
          <PhotoField
            previewUrl={data.hasPhoto ? photoUrl(id, data.updatedAt) : null}
            onSelect={(file) => photoUpload.mutate(file)}
            onRemove={() => photoRemoval.mutate()}
            busy={photoUpload.isPending || photoRemoval.isPending}
            error={photoError}
          />
        }
        media={<MediaManager clientId={id} media={data.media ?? []} hasPhoto={data.hasPhoto} onChange={setClient} />}
        footerExtra={
          <button type="button" className={forms.buttonDanger} onClick={confirmDelete} disabled={removal.isPending}>
            {removal.isPending ? 'Excluindo…' : 'Excluir cadastro'}
          </button>
        }
      />
      {removal.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(removal.error).detail}
        </p>
      )}
    </section>
  )
}
