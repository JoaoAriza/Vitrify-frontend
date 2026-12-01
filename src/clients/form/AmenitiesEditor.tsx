import { useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'
import { AMENITY_GROUPS } from '../constants'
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

/**
 * Comodidades da aba "Sobre" do Google (marcadas na importação; dá para corrigir) e a nota do
 * Google, que a vitrine mostra se "mostrar na vitrine" estiver marcado.
 */
export function AmenitiesEditor({ google }: { google: GoogleRatingInfo | null }) {
  const { register } = useFormContext<ClientFormValues>()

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
      <p className={forms.hint}>
        Na importação, vem marcado o que o Google informa na aba “Sobre” do lugar. Aparece na vitrine em
        “Comodidades” e nos destaques.
      </p>
      <div className={styles.amenityGroups}>
        {AMENITY_GROUPS.map((group) => (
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
    </div>
  )
}
