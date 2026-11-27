import { useFieldArray, useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

const MAX_SERVICES = 30

export function ServicesEditor() {
  const { register, control } = useFormContext<ClientFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'services' })

  return (
    <div className={forms.form}>
      {fields.length === 0 && <p className={forms.hint}>Nenhum serviço ou produto ainda.</p>}

      {fields.map((field, index) => (
        <div key={field.id} className={styles.row}>
          <Field name={`services.${index}.name`} label="Nome *" htmlFor={`service-${index}-name`}>
            <input id={`service-${index}-name`} className={forms.input} {...register(`services.${index}.name`)} />
          </Field>
          <Field name={`services.${index}.price`} label="Preço" htmlFor={`service-${index}-price`}>
            <input
              id={`service-${index}-price`}
              className={forms.input}
              placeholder="R$ 35 / sob consulta"
              {...register(`services.${index}.price`)}
            />
          </Field>
          <Field name={`services.${index}.description`} label="Descrição" htmlFor={`service-${index}-description`}>
            <input
              id={`service-${index}-description`}
              className={forms.input}
              {...register(`services.${index}.description`)}
            />
          </Field>
          <button
            type="button"
            className={`${forms.linkButton} ${styles.removeButton}`}
            onClick={() => remove(index)}
            aria-label={`Remover serviço ${index + 1}`}
          >
            Remover
          </button>
        </div>
      ))}

      <div>
        <button
          type="button"
          className={forms.buttonSecondary}
          disabled={fields.length >= MAX_SERVICES}
          onClick={() => append({ name: '', price: '', description: '' })}
        >
          + Adicionar serviço ou produto
        </button>
      </div>
    </div>
  )
}
