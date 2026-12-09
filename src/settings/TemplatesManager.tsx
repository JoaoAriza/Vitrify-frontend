import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import {
  createTemplate,
  deleteTemplate,
  listTemplates,
  previewTemplate,
  updateTemplate,
  type MessageTemplate,
  type TemplateInput,
  type TemplatePurpose,
} from '../api/templates'
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '../clients/constants'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import forms from '../styles/forms.module.css'
import styles from './TemplatesManager.module.css'

const PURPOSE_LABELS: Record<TemplatePurpose, string> = {
  AMOSTRA: 'Primeiro contato com imagem',
  CONVITE: 'Primeiro contato só texto',
  AMOSTRA_VIDEO: 'Primeiro contato com vídeo',
  VIDEO: 'Envio do vídeo (depois do aceite)',
  BENEFICIOS_AMOSTRA: 'Benefícios após o primeiro contato (imagem ou vídeo)',
  BENEFICIOS_VIDEO: 'Benefícios após o vídeo do aceite',
  PROPOSTA: 'Proposta',
}

const VARIABLES = ['estabelecimento', 'cidade', 'meuNome', 'minhaEmpresa', 'link']
const PROPOSAL_VARIABLES = ['estabelecimento', 'cidade', 'pacote', 'itens', 'valores', 'meuNome', 'minhaEmpresa']

type Editing = { id: string | null; input: TemplateInput }

function TemplateEditor({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [input, setInput] = useState<TemplateInput>(editing.input)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [rootError, setRootError] = useState<string | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  const debouncedBody = useDebouncedValue(input.body, 300)
  const preview = useQuery({
    queryKey: ['template-preview', input.purpose, debouncedBody],
    queryFn: () => previewTemplate(debouncedBody, input.purpose),
    enabled: debouncedBody.trim().length > 0,
  })

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ['message-templates'] })
    queryClient.invalidateQueries({ queryKey: ['contact-preview'] })
    onClose()
  }

  const fail = (error: unknown) => {
    const problem = toProblem(error)
    setErrors(problem.errors)
    setRootError(Object.keys(problem.errors).length ? null : problem.detail)
  }

  const save = useMutation({
    mutationFn: () => (editing.id ? updateTemplate(editing.id, input) : createTemplate(input)),
    onMutate: () => {
      setErrors({})
      setRootError(null)
    },
    onSuccess: done,
    onError: fail,
  })
  const remove = useMutation({ mutationFn: () => deleteTemplate(editing.id!), onSuccess: done, onError: fail })

  const insertVariable = (name: string) => {
    const token = `{{${name}}}`
    const el = bodyRef.current
    const start = el?.selectionStart ?? input.body.length
    const end = el?.selectionEnd ?? input.body.length
    const body = input.body.slice(0, start) + token + input.body.slice(end)
    setInput({ ...input, body })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const unknown = preview.data?.unknownVariables ?? []

  return (
    <div className={styles.editor}>
      {rootError && (
        <p className={forms.alert} role="alert">
          {rootError}
        </p>
      )}
      <div className={styles.row}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="tpl-locale">
            Idioma
          </label>
          <select
            id="tpl-locale"
            className={forms.input}
            value={input.locale}
            onChange={(e) => setInput({ ...input, locale: e.target.value })}
          >
            {SUPPORTED_LOCALES.map((l) => (
              <option key={l} value={l}>
                {LOCALE_LABELS[l]}
              </option>
            ))}
          </select>
        </div>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="tpl-purpose">
            Finalidade
          </label>
          <select
            id="tpl-purpose"
            className={forms.input}
            value={input.purpose}
            onChange={(e) => setInput({ ...input, purpose: e.target.value as TemplatePurpose })}
          >
            {Object.entries(PURPOSE_LABELS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="tpl-name">
            Nome
          </label>
          <input
            id="tpl-name"
            className={forms.input}
            value={input.name}
            onChange={(e) => setInput({ ...input, name: e.target.value })}
          />
          {errors.name && <span className={forms.error}>{errors.name}</span>}
        </div>
      </div>

      <div className={forms.field}>
        <label className={forms.label} htmlFor="tpl-body">
          Mensagem
        </label>
        <div className={styles.chips} aria-label="Inserir variável">
          {(input.purpose === 'PROPOSTA' ? PROPOSAL_VARIABLES : VARIABLES).map((v) => (
            <button key={v} type="button" className={styles.chip} onClick={() => insertVariable(v)}>
              {`{{${v}}}`}
            </button>
          ))}
        </div>
        <textarea
          id="tpl-body"
          ref={bodyRef}
          className={forms.input}
          rows={6}
          value={input.body}
          onChange={(e) => setInput({ ...input, body: e.target.value })}
          aria-invalid={errors.body || unknown.length ? 'true' : 'false'}
        />
        <span className={forms.hint}>
          {input.purpose === 'PROPOSTA'
            ? '{{pacote}} é o nome do nível, {{itens}} é a lista do que ele inclui e {{valores}} são a criação e a mensalidade. Os três saem no idioma do cliente.'
            : '{{link}} fica vazio enquanto as vitrines só existem neste PC.'}
        </span>
        {errors.body && <span className={forms.error}>{errors.body}</span>}
        {!errors.body && unknown.length > 0 && (
          <span className={forms.error} role="alert">
            Variável desconhecida: {unknown.map((u) => `{{${u}}}`).join(', ')}
          </span>
        )}
      </div>

      <div className={forms.field}>
        <span className={forms.label}>Prévia (dados de exemplo)</span>
        <p className={styles.preview} aria-live="polite">
          {preview.data?.text ?? '—'}
        </p>
      </div>

      <label className={forms.checkbox}>
        <input
          type="checkbox"
          checked={input.isDefault}
          onChange={(e) => setInput({ ...input, isDefault: e.target.checked })}
        />
        Padrão para {LOCALE_LABELS[input.locale] ?? input.locale} · {PURPOSE_LABELS[input.purpose].toLowerCase()}
      </label>

      <div className={styles.editorActions}>
        <div className={forms.actions}>
          <button type="button" className={forms.button} onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Salvando…' : 'Salvar template'}
          </button>
          <button type="button" className={forms.buttonSecondary} onClick={onClose}>
            Cancelar
          </button>
        </div>
        {editing.id && !editing.input.isDefault && (
          <button
            type="button"
            className={forms.buttonDanger}
            onClick={() => window.confirm('Excluir este template?') && remove.mutate()}
            disabled={remove.isPending}
          >
            Excluir
          </button>
        )}
      </div>
    </div>
  )
}

/** Templates de mensagem por idioma (HANDOFF §4.5: editor com preview em Configurações). */
export function TemplatesManager() {
  const templates = useQuery({ queryKey: ['message-templates'], queryFn: listTemplates })
  const [editing, setEditing] = useState<Editing | null>(null)

  const edit = (t: MessageTemplate) =>
    setEditing({
      id: t.id,
      input: { locale: t.locale, purpose: t.purpose, name: t.name, body: t.body, isDefault: t.isDefault },
    })

  if (templates.isPending) return <p className={forms.hint}>Carregando…</p>
  if (templates.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(templates.error).detail}
      </p>
    )
  }

  return (
    <div className={forms.form}>
      {editing ? (
        <TemplateEditor key={editing.id ?? 'novo'} editing={editing} onClose={() => setEditing(null)} />
      ) : (
        <div>
          <button
            type="button"
            className={forms.buttonSecondary}
            onClick={() =>
              setEditing({
                id: null,
                input: { locale: 'pt-BR', purpose: 'AMOSTRA', name: '', body: '', isDefault: false },
              })
            }
          >
            + Novo template
          </button>
        </div>
      )}

      {SUPPORTED_LOCALES.map((locale) => {
        const items = templates.data.filter((t) => t.locale === locale)
        if (items.length === 0) return null
        return (
          <div key={locale} className={styles.group}>
            <h3 className={styles.groupTitle}>{LOCALE_LABELS[locale]}</h3>
            <ul className={styles.list}>
              {items.map((t) => (
                <li key={t.id} className={styles.item}>
                  <div>
                    <strong>{t.name}</strong> <span className={forms.hint}>· {PURPOSE_LABELS[t.purpose]}</span>
                    {t.isDefault && <span className={styles.badge}>padrão</span>}
                    <p className={styles.excerpt}>{t.body}</p>
                  </div>
                  <button type="button" className={forms.linkButton} onClick={() => edit(t)}>
                    Editar
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
