import { useMemo, type ReactNode } from 'react'
import { FormProvider, useForm, useWatch, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Amenity, ClientPayload, ClientWebFindings } from '../../api/clients'
import type { Country } from '../../api/reference'
import { toProblem } from '../../api/problem'
import {
  CATEGORIES,
  LOCALE_LABELS,
  MEDIA_MAX_GALLERY_PHOTOS,
  MEDIA_MAX_GALLERY_VIDEOS,
  SUPPORTED_LOCALES,
} from '../constants'
import forms from '../../styles/forms.module.css'
import { AmenitiesEditor, type GoogleRatingInfo } from './AmenitiesEditor'
import { Field } from './Field'
import { clientFormSchema, formToPayload, serverErrorPath, type ClientFormValues } from './formModel'
import { OpeningHoursEditor } from './OpeningHoursEditor'
import { PhoneSection } from './PhoneSection'
import { ServicesEditor } from './ServicesEditor'
import { TestimonialsEditor } from './TestimonialsEditor'
import { ThemeEditor } from './ThemeEditor'
import { WebFinder } from './WebFinder'
import styles from './ClientForm.module.css'

interface ClientFormProps {
  defaultValues: ClientFormValues
  countries: Country[]
  /** Rejeita com o erro da API: os erros por campo são mostrados nos campos. */
  onSubmit: (payload: ClientPayload) => Promise<unknown>
  submitLabel: string
  photo: ReactNode
  /** Envio de fotos e vídeos (fundo do topo e galeria), embaixo das caixas de seleção. */
  media?: ReactNode
  /** Ações extras no rodapé (ex.: excluir). */
  footerExtra?: ReactNode
  /** Mensagem de sucesso (ex.: "Alterações salvas."). */
  notice?: string | null
  /** Nota do Google (cliente importado do Maps); null = não tem. */
  google?: GoogleRatingInfo | null
  /** Consulta o Google de novo e devolve as comodidades (só em cliente importado do Maps). */
  fetchAmenities?: () => Promise<Amenity[]>
  /** Procura o site e as redes dele na web (só em cliente já cadastrado). */
  findOnWeb?: () => Promise<ClientWebFindings>
}

const TIME_ZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []

export function ClientForm({
  defaultValues,
  countries,
  onSubmit,
  submitLabel,
  photo,
  media,
  footerExtra,
  notice,
  google = null,
  fetchAmenities,
  findOnWeb,
}: ClientFormProps) {
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues,
  })
  const { register, handleSubmit, setError, control, formState } = form

  const countryCode = useWatch({ control, name: 'countryCode' })
  const country = countries.find((c) => c.code === countryCode)
  const { mapped, others } = useMemo(
    () => ({
      mapped: countries.filter((c) => c.mapped),
      others: countries.filter((c) => !c.mapped),
    }),
    [countries],
  )

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(formToPayload(values))
    } catch (error) {
      const problem = toProblem(error)
      const unmapped: string[] = []
      let first = true
      for (const [key, message] of Object.entries(problem.errors)) {
        const path = serverErrorPath(key, values)
        if (path) {
          setError(path as Path<ClientFormValues>, { message }, { shouldFocus: first })
          first = false
        } else {
          unmapped.push(message)
        }
      }
      setError('root', { message: [problem.detail, ...unmapped].join(' ') })
    }
  })

  const autoLocaleLabel = country ? (LOCALE_LABELS[country.defaultLocale] ?? country.defaultLocale) : '—'

  return (
    <FormProvider {...form}>
      <form className={styles.form} onSubmit={submit} noValidate>
        {formState.errors.root?.message && (
          <p className={forms.alert} role="alert">
            {formState.errors.root.message}
          </p>
        )}
        {notice && !formState.isDirty && (
          <p className={forms.success} role="status">
            {notice}
          </p>
        )}

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Identificação</legend>
          <div className={styles.grid}>
            <Field name="businessName" label="Nome do estabelecimento *" className={styles.wide}>
              <input id="businessName" className={forms.input} {...register('businessName')} />
            </Field>
            <Field name="category" label="Categoria *" hint="Escolha da lista ou digite.">
              <input id="category" list="category-options" className={forms.input} {...register('category')} />
              <datalist id="category-options">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field
              name="legalInfo"
              label="Dados legais da empresa (opcional)"
              className={styles.wide}
              hint="Razão social, CNPJ/NIF/VAT e registro. Aparecem no rodapé da vitrine e no aviso de privacidade; em vários países da Europa o site de uma empresa precisa ter isso."
            >
              <input
                id="legalInfo"
                className={forms.input}
                placeholder="Padaria Exemplo Ltda · CNPJ 12.345.678/0001-90"
                {...register('legalInfo')}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Local</legend>
          <div className={styles.grid}>
            <Field
              name="countryCode"
              label="País *"
              hint={
                country?.mapped
                  ? `Idioma padrão: ${autoLocaleLabel} · moeda ${country.currency}`
                  : country
                    ? `País sem idioma mapeado: usa ${autoLocaleLabel}.`
                    : undefined
              }
            >
              <select id="countryCode" className={forms.input} {...register('countryCode')}>
                <optgroup label="Com idioma configurado">
                  {mapped.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Outros países">
                  {others.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </Field>
            <Field name="region" label="Estado / região">
              <input id="region" className={forms.input} {...register('region')} />
            </Field>
            <Field name="city" label="Cidade *">
              <input id="city" className={forms.input} {...register('city')} />
            </Field>
            <Field name="address" label="Endereço" className={styles.wide}>
              <input id="address" className={forms.input} {...register('address')} />
            </Field>
          </div>
          <label className={forms.checkbox}>
            <input type="checkbox" {...register('servesAtCustomer')} /> Atende no endereço do cliente (vai até ele e
            não recebe ninguém no local)
          </label>
          <p className={forms.hint}>
            A vitrine diz “vamos até você” em vez de “venha nos visitar” e não mostra estacionamento, acessibilidade
            nem ambiente. Eletricista e encanador: no cadastro novo, se você não mexer, já sai marcado.
          </p>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Contato</legend>
          <PhoneSection />
          <div className={styles.grid}>
            <Field name="email" label="E-mail">
              <input id="email" type="email" className={forms.input} {...register('email')} />
            </Field>
            <Field name="website" label="Site atual" hint="Vazio se não tem site.">
              <input id="website" className={forms.input} placeholder="padaria.com.br" {...register('website')} />
            </Field>
            {defaultValues.deadWebsite && (
              <Field
                name="deadWebsite"
                label="Site fora do ar"
                hint="O link que está no Google e não abre mais: o primeiro contato avisa disso. Apague para sair a mensagem normal."
              >
                <input id="deadWebsite" className={forms.input} {...register('deadWebsite')} />
              </Field>
            )}
            <Field name="instagram" label="Instagram">
              <input id="instagram" className={forms.input} placeholder="@perfil" {...register('instagram')} />
            </Field>
            <Field name="facebook" label="Facebook">
              <input id="facebook" className={forms.input} placeholder="nome da página" {...register('facebook')} />
            </Field>
          </div>
          {findOnWeb && <WebFinder find={findOnWeb} />}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Conteúdo da vitrine</legend>
          <div className={styles.grid}>
            <Field name="tagline" label="Slogan / descrição curta" className={styles.wide}>
              <input id="tagline" className={forms.input} {...register('tagline')} />
            </Field>
            <Field name="about" label="Sobre" className={styles.wide}>
              <textarea id="about" className={forms.input} rows={4} {...register('about')} />
            </Field>
          </div>
          <span className={forms.label}>Serviços, produtos ou cardápio</span>
          <ServicesEditor />
          <span className={forms.label}>Horário</span>
          <OpeningHoursEditor />
          <label className={forms.checkbox}>
            <input type="checkbox" {...register('googleHoursMissing')} /> A ficha do Google está sem horário
          </label>
          <p className={forms.hint}>
            O primeiro contato avisa disso e sai só em texto. Não depende do horário acima, que é o da vitrine. Com um
            site no cadastro sai a mensagem normal; com um site fora do ar, o aviso é o do site.
          </p>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Comodidades e nota do Google</legend>
          <AmenitiesEditor google={google} fetchFromGoogle={fetchAmenities} />
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>O que dizem os clientes (opcional)</legend>
          <TestimonialsEditor />
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Idioma e fuso</legend>
          <div className={styles.grid}>
            <Field name="locale" label="Idioma da mensagem e da vitrine">
              <select id="locale" className={forms.input} {...register('locale')}>
                <option value="">Automático — {autoLocaleLabel}</option>
                {SUPPORTED_LOCALES.map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABELS[code]}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              name="timeZone"
              label="Fuso horário"
              hint="Vazio = automático (pelo país, pelo estado ou pelo DDD). Define a janela de envio da Fila do dia."
            >
              <input
                id="timeZone"
                list="time-zone-options"
                className={forms.input}
                placeholder={country?.singleTimeZone ? `Automático (${country.defaultTimeZone})` : 'Automático'}
                {...register('timeZone')}
              />
              <datalist id="time-zone-options">
                {TIME_ZONES.map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
            </Field>
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Tema da vitrine</legend>
          <ThemeEditor />
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Foto (opcional)</legend>
          {photo}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Fotos e vídeos da vitrine</legend>
          <p className={forms.hint}>
            Marque o que entra na vitrine. As caixas valem quando você salva o cadastro; os arquivos sobem na
            hora. Depois de mudar, gere as vitrines de novo.
          </p>
          <div className={styles.mediaToggles}>
            <label className={forms.checkbox}>
              <input type="checkbox" {...register('heroMediaEnabled')} /> Fundo do topo — foto ou vídeo atrás do
              nome, com o texto por cima
            </label>
            <label className={forms.checkbox}>
              <input type="checkbox" {...register('galleryPhotosEnabled')} /> Galeria de fotos (até{' '}
              {MEDIA_MAX_GALLERY_PHOTOS})
            </label>
            <label className={forms.checkbox}>
              <input type="checkbox" {...register('galleryVideosEnabled')} /> Vídeos na galeria (até{' '}
              {MEDIA_MAX_GALLERY_VIDEOS}, sem som)
            </label>
          </div>
          {media}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Observações</legend>
          <Field name="notes" label="Notas internas" hint="Só para você — não aparece na vitrine.">
            <textarea id="notes" className={forms.input} rows={3} {...register('notes')} />
          </Field>
        </fieldset>

        <div className={styles.footer}>
          <div className={forms.actions}>
            <button type="submit" className={forms.button} disabled={formState.isSubmitting}>
              {formState.isSubmitting ? 'Salvando…' : submitLabel}
            </button>
            {formState.isDirty && <span className={forms.hint}>Alterações não salvas</span>}
          </div>
          {footerExtra}
        </div>
      </form>
    </FormProvider>
  )
}
