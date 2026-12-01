import { useState } from 'react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import { parseMenuList } from './menuList'
import styles from './ClientForm.module.css'

const MAX_SERVICES = 30

export function ServicesEditor() {
  const { register, control } = useFormContext<ClientFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'services' })
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const addPasted = () => {
    const items = parseMenuList(pasted)
    const room = MAX_SERVICES - fields.length
    append(items.slice(0, room))
    setNotice(
      items.length > room
        ? `Cabem ${MAX_SERVICES} itens: ${items.length - room} ficaram de fora.`
        : `${items.length} item(ns) adicionado(s).`,
    )
    setPasted('')
    setPasting(false)
  }

  return (
    <div className={forms.form}>
      {fields.length === 0 && <p className={forms.hint}>Nenhum serviço, produto ou item do cardápio ainda.</p>}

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

      {pasting && (
        <div className={styles.pastePanel}>
          <label className={forms.label} htmlFor="paste-list">
            Cole a lista (uma linha por item)
          </label>
          <textarea
            id="paste-list"
            className={forms.input}
            rows={7}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={'Brigadeiro - R$ 4,00\nBolo de cenoura - R$ 9,90\nCafé expresso'}
          />
          <span className={forms.hint}>
            O preço no fim da linha (depois de “-”, “:” ou com R$) vai para o campo Preço. Dá para colar o cardápio que o
            cliente mandou no WhatsApp.
          </span>
          <div className={forms.actions}>
            <button type="button" className={forms.button} disabled={pasted.trim() === ''} onClick={addPasted}>
              Adicionar à lista
            </button>
            <button type="button" className={forms.buttonSecondary} onClick={() => setPasting(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p className={forms.hint} role="status">
          {notice}
        </p>
      )}

      <div className={forms.actions}>
        <button
          type="button"
          className={forms.buttonSecondary}
          disabled={fields.length >= MAX_SERVICES}
          onClick={() => append({ name: '', price: '', description: '' })}
        >
          + Adicionar serviço ou produto
        </button>
        {!pasting && (
          <button
            type="button"
            className={forms.buttonSecondary}
            disabled={fields.length >= MAX_SERVICES}
            onClick={() => {
              setNotice(null)
              setPasting(true)
            }}
          >
            Colar lista (cardápio)
          </button>
        )}
      </div>
    </div>
  )
}
