import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { fetchSettings, type FirstContactMode } from '../api/settings'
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
  SITE_FORA_DO_AR: 'Primeiro contato: site fora do ar',
  SEM_HORARIO: 'Primeiro contato: ficha sem horário',
  VIDEO: 'Envio do vídeo (depois do aceite)',
  BENEFICIOS_AMOSTRA: 'Benefícios após o primeiro contato (imagem ou vídeo)',
  BENEFICIOS_VIDEO: 'Benefícios após o vídeo do aceite',
  PROPOSTA: 'Proposta',
}

const VARIABLES = ['estabelecimento', 'cidade', 'meuNome', 'minhaEmpresa', 'link']
const PURPOSE_VARIABLES: Partial<Record<TemplatePurpose, string[]>> = {
  PROPOSTA: ['estabelecimento', 'cidade', 'pacote', 'itens', 'valores', 'meuNome', 'minhaEmpresa'],
  SITE_FORA_DO_AR: ['estabelecimento', 'cidade', 'siteAntigo', 'meuNome', 'minhaEmpresa'],
}

const LINK_HINT = '{{link}} fica vazio enquanto as vitrines só existem neste PC.'
const PURPOSE_HINTS: Partial<Record<TemplatePurpose, string>> = {
  PROPOSTA:
    '{{pacote}} é o nome do nível, {{itens}} é a lista do que ele inclui e {{valores}} são a criação e a mensalidade. Os três saem no idioma do cliente.',
  SITE_FORA_DO_AR: '{{siteAntigo}} é o endereço que não abre mais, como está no Google (sem “https://” nem “www.”).',
}

type Editing = { id: string | null; input: TemplateInput }

/** Ao fechar, diz o idioma do template salvo (a lista volta para ele); cancelar não diz nada. */
function TemplateEditor({ editing, onClose }: { editing: Editing; onClose: (savedLocale?: string) => void }) {
  const queryClient = useQueryClient()
  const [input, setInput] = useState<TemplateInput>(editing.input)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [rootError, setRootError] = useState<string | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)

  // O editor toma o lugar da lista: traz ele para a tela, mesmo se o "Editar" estava lá embaixo.
  useEffect(() => {
    editorRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])

  const debouncedBody = useDebouncedValue(input.body, 300)
  const preview = useQuery({
    queryKey: ['template-preview', input.purpose, debouncedBody],
    queryFn: () => previewTemplate(debouncedBody, input.purpose),
    enabled: debouncedBody.trim().length > 0,
  })

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ['message-templates'] })
    queryClient.invalidateQueries({ queryKey: ['contact-preview'] })
    queryClient.invalidateQueries({ queryKey: ['queue'] })
    onClose(input.locale)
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
    <div className={styles.editor} ref={editorRef}>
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
          {(PURPOSE_VARIABLES[input.purpose] ?? VARIABLES).map((v) => (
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
        <span className={forms.hint}>{PURPOSE_HINTS[input.purpose] ?? LINK_HINT}</span>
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
          <button type="button" className={forms.buttonSecondary} onClick={() => onClose()}>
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

/** Onde cada finalidade entra na conversa, na ordem em que acontece. */
const SECTIONS: { title: string; hint?: string; purposes: { purpose: TemplatePurpose; label: string }[] }[] = [
  {
    title: 'Primeiro contato',
    hint: 'Sai o que está “em uso”: o jeito escolhido em Remetente e limites › Primeiro contato. Para quem tem no Google um site fora do ar, ou a ficha sem horário, sai o texto próprio, sem precisar escolher.',
    purposes: [
      { purpose: 'AMOSTRA', label: 'Com imagem' },
      { purpose: 'CONVITE', label: 'Só texto' },
      { purpose: 'AMOSTRA_VIDEO', label: 'Com vídeo' },
      { purpose: 'SITE_FORA_DO_AR', label: 'Site fora do ar (só texto)' },
      { purpose: 'SEM_HORARIO', label: 'Ficha sem horário (só texto)' },
    ],
  },
  {
    title: 'Depois do primeiro contato',
    purposes: [{ purpose: 'BENEFICIOS_AMOSTRA', label: 'Frase de benefícios (depois da imagem ou do vídeo)' }],
  },
  {
    title: 'Depois do aceite',
    hint: 'Para quem aceitou a amostra. Quem recebeu o vídeo no primeiro contato não recebe de novo.',
    purposes: [
      { purpose: 'VIDEO', label: 'Envio do vídeo' },
      { purpose: 'BENEFICIOS_VIDEO', label: 'Frase de benefícios (depois do vídeo)' },
    ],
  },
  { title: 'Proposta', purposes: [{ purpose: 'PROPOSTA', label: 'Proposta' }] },
]

const IN_USE: Record<FirstContactMode, TemplatePurpose> = {
  IMAGEM: 'AMOSTRA',
  TEXTO: 'CONVITE',
  VIDEO: 'AMOSTRA_VIDEO',
}

function LocaleTabs({ value, onChange }: { value: string; onChange: (locale: string) => void }) {
  const listRef = useRef<HTMLDivElement>(null)

  // Setas, Home e End andam entre as abas (padrão de abas acessíveis); Tab sai delas.
  const move = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = SUPPORTED_LOCALES.length - 1
    const at = SUPPORTED_LOCALES.indexOf(value)
    const targets: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: last }
    const next = targets[e.key]
    if (next === undefined) return
    e.preventDefault()
    const locale = SUPPORTED_LOCALES[(next + last + 1) % (last + 1)]
    onChange(locale)
    listRef.current?.querySelector<HTMLButtonElement>(`[data-locale="${locale}"]`)?.focus()
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label="Idioma dos templates" ref={listRef}>
      {SUPPORTED_LOCALES.map((locale) => {
        const selected = locale === value
        return (
          <button
            key={locale}
            type="button"
            role="tab"
            id={`tpl-tab-${locale}`}
            data-locale={locale}
            aria-selected={selected}
            aria-controls="tpl-panel"
            tabIndex={selected ? 0 : -1}
            className={selected ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            onClick={() => onChange(locale)}
            onKeyDown={move}
          >
            {LOCALE_LABELS[locale]}
          </button>
        )
      })}
    </div>
  )
}

interface PurposeRowProps {
  label: string
  versions: MessageTemplate[]
  inUse: boolean
  onEdit: (t: MessageTemplate) => void
  onCreate: () => void
}

/** Uma finalidade: o texto padrão à mostra; as outras versões (as "anteriores") recolhidas. */
function PurposeRow({ label, versions, inUse, onEdit, onCreate }: PurposeRowProps) {
  const main = versions.find((t) => t.isDefault)
  const others = versions.filter((t) => t !== main)

  return (
    <li className={styles.item}>
      <div className={styles.itemBody}>
        <div className={styles.itemHeader}>
          <strong>{label}</strong>
          {inUse && <span className={styles.badge}>em uso</span>}
        </div>
        {main ? (
          <p className={styles.excerpt}>{main.body}</p>
        ) : (
          <p className={forms.error}>Nenhuma versão marcada como padrão neste idioma.</p>
        )}
        {others.length > 0 && (
          <details className={styles.others}>
            <summary className={forms.hint}>Outras versões ({others.length})</summary>
            <ul className={styles.otherList}>
              {others.map((t) => (
                <li key={t.id} className={styles.other}>
                  <span>{t.name}</span>
                  <button
                    type="button"
                    className={forms.linkButton}
                    aria-label={`Editar ${t.name}`}
                    onClick={() => onEdit(t)}
                  >
                    Editar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {main ? (
        <button type="button" className={forms.linkButton} aria-label={`Editar ${label}`} onClick={() => onEdit(main)}>
          Editar
        </button>
      ) : (
        <button type="button" className={forms.linkButton} aria-label={`Criar ${label}`} onClick={onCreate}>
          Criar
        </button>
      )}
    </li>
  )
}

/**
 * Templates de mensagem (HANDOFF §4.5: editor com preview em Configurações), um idioma por vez e na
 * ordem da conversa. Editar troca a lista pelo editor.
 */
export function TemplatesManager() {
  const templates = useQuery({ queryKey: ['message-templates'], queryFn: listTemplates })
  const settings = useQuery({ queryKey: ['settings'], queryFn: fetchSettings })
  const [locale, setLocale] = useState('pt-BR')
  const [editing, setEditing] = useState<Editing | null>(null)

  const edit = (t: MessageTemplate) =>
    setEditing({
      id: t.id,
      input: { locale: t.locale, purpose: t.purpose, name: t.name, body: t.body, isDefault: t.isDefault },
    })
  const create = (purpose: TemplatePurpose, isDefault: boolean) =>
    setEditing({ id: null, input: { locale, purpose, name: '', body: '', isDefault } })

  if (templates.isPending) return <p className={forms.hint}>Carregando…</p>
  if (templates.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(templates.error).detail}
      </p>
    )
  }

  if (editing) {
    return (
      <TemplateEditor
        key={editing.id ?? 'novo'}
        editing={editing}
        onClose={(savedLocale) => {
          setEditing(null)
          if (savedLocale) setLocale(savedLocale)
        }}
      />
    )
  }

  const inUse = settings.data ? IN_USE[settings.data.firstContactMode] : null
  const ofLocale = templates.data.filter((t) => t.locale === locale)

  return (
    <div className={forms.form}>
      <LocaleTabs value={locale} onChange={setLocale} />
      <div id="tpl-panel" role="tabpanel" aria-labelledby={`tpl-tab-${locale}`} className={styles.panel}>
        {SECTIONS.map((section) => (
          <section key={section.title} className={styles.section} aria-label={section.title}>
            <h3 className={styles.sectionTitle}>{section.title}</h3>
            {section.hint && <p className={forms.hint}>{section.hint}</p>}
            <ul className={styles.list}>
              {section.purposes.map(({ purpose, label }) => (
                <PurposeRow
                  key={purpose}
                  label={label}
                  versions={ofLocale.filter((t) => t.purpose === purpose)}
                  inUse={purpose === inUse}
                  onEdit={edit}
                  onCreate={() => create(purpose, true)}
                />
              ))}
            </ul>
          </section>
        ))}
        <div>
          <button type="button" className={forms.buttonSecondary} onClick={() => create('AMOSTRA', false)}>
            + Novo template em {LOCALE_LABELS[locale]}
          </button>
        </div>
      </div>
    </div>
  )
}
