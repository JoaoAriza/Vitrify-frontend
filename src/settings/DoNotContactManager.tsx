import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDoNotContact, listDoNotContact, removeDoNotContact } from '../api/doNotContact'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import { formatDateTime } from '../contact/format'
import forms from '../styles/forms.module.css'
import styles from './TemplatesManager.module.css'

/** Lista "não contatar" (HANDOFF §4.5, LGPD): bloqueia link, envio e importação. */
export function DoNotContactManager() {
  const queryClient = useQueryClient()
  const entries = useQuery({ queryKey: ['do-not-contact'], queryFn: listDoNotContact })
  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('BR')
  const [reason, setReason] = useState('')
  const [phoneError, setPhoneError] = useState<string | null>(null)

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['do-not-contact'] }),
      queryClient.invalidateQueries({ queryKey: ['contact-preview'] }),
      queryClient.invalidateQueries({ queryKey: ['client'] }),
    ])

  const add = useMutation({
    mutationFn: () => addDoNotContact({ phone, countryCode, reason: reason || undefined }),
    onMutate: () => setPhoneError(null),
    onSuccess: async () => {
      setPhone('')
      setReason('')
      await refresh()
    },
    onError: (error) => {
      const problem = toProblem(error)
      setPhoneError(problem.errors.phone ?? problem.detail)
    },
  })
  const remove = useMutation({ mutationFn: removeDoNotContact, onSuccess: refresh })

  return (
    <div className={forms.form}>
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault()
          add.mutate()
        }}
      >
        <div className={forms.field}>
          <label className={forms.label} htmlFor="dnc-phone">
            Telefone
          </label>
          <input id="dnc-phone" className={forms.input} value={phone} onChange={(e) => setPhone(e.target.value)} />
          {phoneError && (
            <span className={forms.error} role="alert">
              {phoneError}
            </span>
          )}
        </div>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="dnc-country">
            País do número
          </label>
          <select
            id="dnc-country"
            className={forms.input}
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
          >
            {(countries.data ?? [{ code: 'BR', name: 'Brasil' }]).map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="dnc-reason">
            Motivo
          </label>
          <input id="dnc-reason" className={forms.input} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className={forms.field}>
          <span className={forms.label} aria-hidden="true">
            &nbsp;
          </span>
          <button type="submit" className={forms.buttonSecondary} disabled={add.isPending || !phone.trim()}>
            Adicionar
          </button>
        </div>
      </form>

      {entries.data && entries.data.length === 0 && <p className={forms.hint}>Ninguém na lista.</p>}
      {entries.data && entries.data.length > 0 && (
        <ul className={styles.list}>
          {entries.data.map((e) => (
            <li key={e.id} className={styles.item}>
              <div>
                <strong>{e.phoneInternational ?? `place_id ${e.placeId}`}</strong>
                <span className={forms.hint}> · desde {formatDateTime(e.createdAt)}</span>
                {e.reason && <p className={styles.excerpt}>{e.reason}</p>}
              </div>
              <button
                type="button"
                className={forms.linkButton}
                onClick={() => window.confirm('Tirar da lista "não contatar"?') && remove.mutate(e.id)}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
