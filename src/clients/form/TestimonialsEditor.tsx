import { useFieldArray, useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'
import { TESTIMONIAL_AUTHOR_MAX, TESTIMONIAL_TEXT_MAX, TESTIMONIALS_MAX } from '../constants'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

const RATINGS = [5, 4, 3, 2, 1]

/**
 * "O que dizem os clientes": depoimentos que o próprio cliente recebeu e pode mostrar.
 * Digitados aqui — nunca copiados das avaliações do Google (termos do Google; e escolher só as
 * boas e apresentar como avaliação engana quem lê).
 */
export function TestimonialsEditor() {
  const { register, control } = useFormContext<ClientFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'testimonials' })

  return (
    <div className={forms.form}>
      <p className={forms.hint}>
        Depoimentos reais que o cliente recebeu (WhatsApp, e-mail, bilhete), com a autorização de quem escreveu. Prefira o
        primeiro nome e a inicial do sobrenome. Não copie avaliações do Google: os termos do Google não permitem. Até{' '}
        {TESTIMONIALS_MAX}; a vitrine mostra na ordem daqui.
      </p>

      {fields.length === 0 && <p className={forms.hint}>Nenhum depoimento: a vitrine fica sem essa parte.</p>}

      {fields.map((field, index) => (
        <div key={field.id} className={styles.testimonialRow}>
          <Field
            name={`testimonials.${index}.text`}
            label={`Depoimento ${index + 1} *`}
            htmlFor={`testimonial-${index}-text`}
            hint={`Até ${TESTIMONIAL_TEXT_MAX} caracteres.`}
            className={styles.wide}
          >
            <textarea
              id={`testimonial-${index}-text`}
              className={forms.input}
              rows={3}
              maxLength={TESTIMONIAL_TEXT_MAX}
              {...register(`testimonials.${index}.text`)}
            />
          </Field>
          <Field name={`testimonials.${index}.author`} label="Quem escreveu *" htmlFor={`testimonial-${index}-author`}>
            <input
              id={`testimonial-${index}-author`}
              className={forms.input}
              placeholder="Maria S."
              maxLength={TESTIMONIAL_AUTHOR_MAX}
              {...register(`testimonials.${index}.author`)}
            />
          </Field>
          <Field name={`testimonials.${index}.rating`} label="Nota" htmlFor={`testimonial-${index}-rating`}>
            <select
              id={`testimonial-${index}-rating`}
              className={forms.input}
              {...register(`testimonials.${index}.rating`, { valueAsNumber: true })}
            >
              {RATINGS.map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? '1 estrela' : `${n} estrelas`}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            className={`${forms.linkButton} ${styles.removeButton}`}
            onClick={() => remove(index)}
            aria-label={`Remover depoimento ${index + 1}`}
          >
            Remover
          </button>
        </div>
      ))}

      <div className={forms.actions}>
        <button
          type="button"
          className={forms.buttonSecondary}
          disabled={fields.length >= TESTIMONIALS_MAX}
          onClick={() => append({ text: '', author: '', rating: 5 })}
        >
          + Adicionar depoimento
        </button>
      </div>
    </div>
  )
}
