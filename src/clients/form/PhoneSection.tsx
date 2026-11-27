import { useQuery } from '@tanstack/react-query'
import { useFormContext, useWatch } from 'react-hook-form'
import { inspectPhone } from '../../api/reference'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { PHONE_TYPE_LABELS } from '../constants'
import forms from '../../styles/forms.module.css'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

/** Telefone + WhatsApp, com a análise do backend (libphonenumber) enquanto digita. */
export function PhoneSection() {
  const { register, control } = useFormContext<ClientFormValues>()
  const [phone, country, whatsappMode] = useWatch({ control, name: ['phone', 'countryCode', 'whatsappMode'] })
  const number = useDebouncedValue(phone.trim(), 400)
  const enoughDigits = number.replace(/\D/g, '').length >= 8

  const inspection = useQuery({
    queryKey: ['phone-inspect', number, country],
    queryFn: () => inspectPhone(number, country),
    enabled: enoughDigits && country.length === 2,
    staleTime: Infinity,
  })

  const info = enoughDigits ? inspection.data : undefined
  const fixedLine = info?.valid && !info.whatsappLikely

  return (
    <div className={styles.grid}>
      <Field
        name="phone"
        label="Telefone *"
        hint={
          <span className={styles.phoneStatus} aria-live="polite">
            {!info && 'Com DDD. Número de outro país: comece com +DDI.'}
            {info && !info.valid && <span className={`${styles.tag} ${styles.tagBad}`}>Número não reconhecido</span>}
            {info?.valid && (
              <>
                <span className={`${styles.tag} ${info.whatsappLikely ? styles.tagOk : styles.tagWarn}`}>
                  {PHONE_TYPE_LABELS[info.type ?? ''] ?? info.type}
                </span>
                <span>{info.international}</span>
                {info.region && info.region !== country && <span>· número de {info.region}</span>}
              </>
            )}
          </span>
        }
      >
        <input id="phone" type="tel" autoComplete="off" className={forms.input} {...register('phone')} />
      </Field>

      <Field name="whatsappMode" label="WhatsApp">
        <select id="whatsappMode" className={forms.input} {...register('whatsappMode')}>
          <option value="auto">
            Automático
            {info?.valid ? (info.whatsappLikely ? ' (celular: sim)' : ' (fixo: não)') : ' (pelo tipo do número)'}
          </option>
          <option value="on">Sim, tem WhatsApp</option>
          <option value="off">Não tem WhatsApp</option>
        </select>
      </Field>

      {fixedLine && whatsappMode === 'auto' && (
        <p className={`${forms.warning} ${styles.wide}`}>
          Provável fixo, sem WhatsApp — este cliente fica fora da Fila do dia. Se você sabe que o número tem
          WhatsApp, escolha “Sim, tem WhatsApp”.
        </p>
      )}
    </div>
  )
}
