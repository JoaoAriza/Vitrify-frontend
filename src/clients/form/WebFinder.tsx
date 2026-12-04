import { useMutation } from '@tanstack/react-query'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import type { ClientWebFindings } from '../../api/clients'
import { toProblem } from '../../api/problem'
import { websiteLabel } from '../../search/labels'
import forms from '../../styles/forms.module.css'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

const FIELDS = [
  { name: 'website', label: 'Site' },
  { name: 'instagram', label: 'Instagram' },
  { name: 'facebook', label: 'Facebook' },
] as const

const sameUrl = (a: string, b: string) => a.trim().replace(/\/+$/, '') === b.replace(/\/+$/, '')

/**
 * "Buscar site e redes na web": preenche só o campo vazio e só o que tem prova (telefone ou cidade
 * na página). O resto aparece com o link para conferir e o "Usar". Quem salva sou eu.
 */
export function WebFinder({ find }: { find: () => Promise<ClientWebFindings> }) {
  const { control, getValues, setValue } = useFormContext<ClientFormValues>()
  const [website, instagram, facebook] = useWatch({ control, name: ['website', 'instagram', 'facebook'] })
  const current = { website, instagram, facebook }
  const { defaultValues: saved } = useFormState({ control })
  const search = useMutation({
    mutationFn: find,
    onSuccess: (found) => {
      for (const { name } of FIELDS) {
        const link = found[name]
        if (link?.sure && !getValues(name).trim()) setValue(name, link.url, { shouldDirty: true })
      }
    },
  })
  const found = search.data ? FIELDS.filter(({ name }) => search.data[name]) : []

  return (
    <div className={forms.form}>
      <div className={forms.actions}>
        <button
          type="button"
          className={forms.buttonSecondary}
          onClick={() => search.mutate()}
          disabled={search.isPending}
        >
          {search.isPending ? 'Buscando na web…' : 'Buscar site e redes na web'}
        </button>
        <span className={forms.hint}>Procura pelo nome e pela cidade já salvos. Usa 1 verificação, às vezes 2.</span>
      </div>
      {search.isError && (
        <p className={forms.error} role="alert">
          {toProblem(search.error).detail}
        </p>
      )}
      {search.data && found.length === 0 && (
        <p className={forms.hint} role="status">
          Não achei site nem rede social dele na web.
        </p>
      )}
      {search.data && found.length > 0 && (
        <ul className={styles.webFound} role="status">
          {found.map(({ name, label }) => {
            const link = search.data[name]!
            const used = sameUrl(current[name], link.url)
            return (
              <li key={name}>
                <span>
                  {label}:{' '}
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {websiteLabel(link.url) ?? link.url}
                  </a>
                </span>
                {used ? (
                  <span className={forms.hint}>
                    {sameUrl(saved?.[name] ?? '', link.url) ? 'já está no cadastro' : 'preenchido; salve o cadastro'}
                  </span>
                ) : (
                  <>
                    <span className={forms.hint}>
                      {link.sure ? 'o campo já tem outro endereço' : 'pode ser de outro com o mesmo nome: confira'}
                    </span>
                    <button
                      type="button"
                      className={forms.linkButton}
                      aria-label={`Usar ${label} ${websiteLabel(link.url) ?? link.url}`}
                      onClick={() => setValue(name, link.url, { shouldDirty: true })}
                    >
                      Usar
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
