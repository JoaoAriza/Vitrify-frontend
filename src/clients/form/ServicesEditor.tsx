import { useMemo, useState } from 'react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'
import { Field } from './Field'
import type { ClientFormValues } from './formModel'
import { parseServiceList } from './menuList'
import styles from './ClientForm.module.css'

const MAX_SERVICES = 30

const PASTE_EXAMPLE = [
  'Gold - R$ 80',
  '- Lavagem externa',
  '- Aspiração',
  '',
  'X-Salada R$ 25,00',
  'Pão, hambúrguer, queijo e alface',
].join('\n')

export function ServicesEditor() {
  const { register, control } = useFormContext<ClientFormValues>()
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'services' })
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  /** Itens sem composição em que o dono abriu o campo (a chave da linha). */
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())

  const preview = useMemo(() => parseServiceList(pasted), [pasted])
  const room = MAX_SERVICES - (replacing ? 0 : fields.length)

  const addPasted = () => {
    const items = preview.items.slice(0, room)
    if (replacing) replace(items)
    else append(items)
    const left = preview.items.length - items.length
    setNotice(
      left > 0
        ? `Cabem ${MAX_SERVICES} itens: ${left} ficaram de fora.`
        : `${items.length} item(ns) ${replacing ? 'no lugar da lista anterior' : 'adicionado(s)'}.`,
    )
    setPasted('')
    setPasting(false)
  }

  return (
    <div className={forms.form}>
      {fields.length === 0 ? (
        <p className={forms.hint}>Nenhum serviço, produto ou item do cardápio ainda.</p>
      ) : (
        <p className={forms.hint}>
          Mais de um preço no mesmo item? Separe com “|”: Carro pequeno R$ 80 | SUV R$ 110.
        </p>
      )}

      {fields.map((field, index) => (
        <div key={field.id} className={styles.service}>
          <div className={styles.row}>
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
          {field.includes !== '' || opened.has(field.id) ? (
            <Field
              name={`services.${index}.includes`}
              label="O que inclui (um por linha)"
              htmlFor={`service-${index}-includes`}
            >
              <textarea
                id={`service-${index}-includes`}
                className={forms.input}
                rows={Math.min(8, Math.max(3, field.includes.split('\n').length))}
                placeholder={'Lavagem externa\nAspiração interna'}
                {...register(`services.${index}.includes`)}
              />
            </Field>
          ) : (
            <button
              type="button"
              className={`${forms.linkButton} ${styles.includesButton}`}
              onClick={() => setOpened((current) => new Set(current).add(field.id))}
              aria-label={`Adicionar o que inclui no serviço ${index + 1}`}
            >
              + O que inclui (etapas, ingredientes)
            </button>
          )}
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
            rows={9}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={PASTE_EXAMPLE}
          />
          <span className={forms.hint}>
            O preço no fim da linha vai para o campo Preço. O que vier com “-”, “•” ou “✅” embaixo do item, ou depois de
            “Inclui:”, vira a composição dele.
          </span>
          {fields.length > 0 && (
            <label className={forms.checkbox}>
              <input type="checkbox" checked={replacing} onChange={(e) => setReplacing(e.target.checked)} /> Trocar a
              lista atual ({fields.length} item(ns)) por esta
            </label>
          )}
          {preview.items.length > 0 && (
            <section className={styles.pastePreview} aria-label="Como vai ficar">
              <span className={forms.label}>Como vai ficar: {preview.items.length} item(ns)</span>
              <ul>
                {preview.items.map((item, index) => (
                  <li key={index} className={index >= room ? styles.pasteLeftOut : undefined}>
                    <strong>{item.name}</strong>
                    {item.price !== '' && ` — ${item.price}`}
                    {item.includes !== '' && (
                      <span className={forms.hint}> Inclui: {item.includes.split('\n').join(', ')}</span>
                    )}
                  </li>
                ))}
              </ul>
              {preview.items.length > room && (
                <span className={forms.hint}>
                  Cabem {MAX_SERVICES} no total: os {preview.items.length - room} últimos ficam de fora.
                </span>
              )}
              {preview.ignored.length > 0 && (
                <span className={forms.hint}>Títulos que não viram item: {preview.ignored.join(', ')}.</span>
              )}
            </section>
          )}
          <div className={forms.actions}>
            <button
              type="button"
              className={forms.button}
              disabled={preview.items.length === 0 || room === 0}
              onClick={addPasted}
            >
              {replacing ? 'Trocar a lista' : 'Adicionar à lista'}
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
          onClick={() => append({ name: '', price: '', description: '', includes: '' })}
        >
          + Adicionar serviço ou produto
        </button>
        {!pasting && (
          <button
            type="button"
            className={forms.buttonSecondary}
            onClick={() => {
              setNotice(null)
              // Lista cheia: só dá para trocar.
              setReplacing(fields.length >= MAX_SERVICES)
              setPasting(true)
            }}
          >
            Colar lista (serviços ou cardápio)
          </button>
        )}
      </div>
    </div>
  )
}
