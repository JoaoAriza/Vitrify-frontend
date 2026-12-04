import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useFormContext, useWatch } from 'react-hook-form'
import { fetchAmenityCatalog, type Amenity } from '../../api/clients'
import { toProblem } from '../../api/problem'
import forms from '../../styles/forms.module.css'
import { FAMILY_LABELS } from '../constants'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

/** O que o Google diz da nota do lugar (só leitura: vem da importação). */
export interface GoogleRatingInfo {
  rating: number
  count: number | null
  mapsUri: string | null
}

const ONE_DECIMAL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const INTEGER = new Intl.NumberFormat('pt-BR')

/** A categoria, esperando parar de digitar (não busca o catálogo a cada letra). */
function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

/** "Buscar no Google": marca o que veio a mais e não desmarca o que eu marquei à mão. */
function GoogleAmenities({ fetchFromGoogle }: { fetchFromGoogle: () => Promise<Amenity[]> }) {
  const { getValues, setValue } = useFormContext<ClientFormValues>()
  const [added, setAdded] = useState(0)
  const refresh = useMutation({
    mutationFn: fetchFromGoogle,
    onSuccess: (found) => {
      const before = getValues('amenities') ?? []
      const missing = found.filter((code) => !before.includes(code))
      if (missing.length > 0) setValue('amenities', [...before, ...missing], { shouldDirty: true })
      setAdded(missing.length)
    },
  })

  const result = () => {
    if (!refresh.data) return null
    if (refresh.data.length === 0) return 'O Google não informa nenhuma comodidade deste lugar: marque as que você souber.'
    if (added === 0) return 'Nada de novo: o que o Google informa já estava marcado.'
    return `${added} ${added === 1 ? 'comodidade marcada' : 'comodidades marcadas'}. Confira e salve o cadastro.`
  }

  return (
    <div className={forms.form}>
      <div className={forms.actions}>
        <button
          type="button"
          className={forms.buttonSecondary}
          onClick={() => refresh.mutate()}
          disabled={refresh.isPending}
        >
          {refresh.isPending ? 'Buscando no Google…' : 'Buscar no Google'}
        </button>
        <span className={forms.hint}>Atualiza a nota e marca as comodidades. Usa 1 consulta de detalhes.</span>
      </div>
      {refresh.isSuccess && (
        <p className={forms.hint} role="status">
          {result()}
        </p>
      )}
      {refresh.isError && (
        <p className={forms.error} role="alert">
          {toProblem(refresh.error).detail}
        </p>
      )}
    </div>
  )
}

/**
 * Comodidades do tipo de negócio da categoria (uma loja de roupas não vê "café da manhã"; uma
 * padaria não vê "provador"). As da aba "Sobre" do Google vêm marcadas na importação; as outras
 * (provador, hora marcada…) são marcadas aqui. Ao salvar, o backend descarta as que não valem
 * para a categoria. E a nota do Google, que a vitrine mostra se "mostrar na vitrine".
 */
export function AmenitiesEditor({
  google,
  fetchFromGoogle,
}: {
  google: GoogleRatingInfo | null
  fetchFromGoogle?: () => Promise<Amenity[]>
}) {
  const { register, control } = useFormContext<ClientFormValues>()
  const category = useDebounced((useWatch({ control, name: 'category' }) ?? '').trim(), 400)
  const checked = useWatch({ control, name: 'amenities' }) ?? []
  const catalog = useQuery({
    queryKey: ['amenity-catalog', category],
    queryFn: () => fetchAmenityCatalog(category),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  })

  const shown = new Set(catalog.data?.groups.flatMap((g) => g.items.map((i) => i.code)) ?? [])
  const dropped = catalog.data ? checked.filter((code) => !shown.has(code)).length : 0

  return (
    <div className={forms.form}>
      {google && (
        <div className={styles.googleRating}>
          <p>
            Nota no Google: <strong>{ONE_DECIMAL.format(google.rating)} ★</strong>
            {google.count != null && <> ({INTEGER.format(google.count)} avaliações)</>}
            {google.mapsUri && (
              <>
                {' · '}
                <a href={google.mapsUri} target="_blank" rel="noopener noreferrer">
                  ver no Google Maps
                </a>
              </>
            )}
          </p>
          <label className={forms.checkbox}>
            <input type="checkbox" {...register('showGoogleRating')} /> Mostrar a nota na vitrine (com o link para as
            avaliações no Google)
          </label>
        </div>
      )}

      {fetchFromGoogle && <GoogleAmenities fetchFromGoogle={fetchFromGoogle} />}

      {catalog.isPending && <p className={forms.hint}>Carregando as comodidades…</p>}
      {catalog.isError && <p className={forms.hint}>Não deu para carregar as comodidades agora.</p>}
      {catalog.data && (
        <>
          <p className={forms.hint}>
            Comodidades de <strong>{FAMILY_LABELS[catalog.data.family]}</strong>, pela categoria
            {category ? ` “${category}”` : ''}. Na importação, vem marcado o que o Google informa na aba “Sobre”;
            o resto (provador, hora marcada…) é com você. Aparece na vitrine em “Comodidades” e nos destaques.
          </p>
          {dropped > 0 && (
            <p className={forms.warning} role="status">
              {dropped} comodidade(s) marcada(s) não vale(m) para esta categoria e sai(em) ao salvar.
            </p>
          )}
          <div className={styles.amenityGroups}>
            {catalog.data.groups.map((group) => (
              <fieldset key={group.code} className={styles.amenityGroup}>
                <legend className={forms.label}>{group.label}</legend>
                {group.items.map((item) => (
                  <label key={item.code} className={forms.checkbox}>
                    <input type="checkbox" value={item.code} {...register('amenities')} /> {item.label}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
