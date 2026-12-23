import { z } from 'zod'
import type {
  Amenity,
  Client,
  ClientPayload,
  FontPairCode,
  TemplateCode,
  ThemeMode,
  TimeRange,
  Weekday,
} from '../../api/clients'
import {
  AMENITY_CODES,
  TESTIMONIAL_AUTHOR_MAX,
  TESTIMONIAL_TEXT_MAX,
  TESTIMONIALS_MAX,
  WEEKDAYS,
} from '../constants'
import { HEX_COLOR } from '../contrast'
import { INCLUDES_LINE_MAX, INCLUDES_MAX, SERVICE_NAME_MAX, SERVICE_PRICE_MAX } from './menuList'

/**
 * Valores do formulário. Tudo string (é o que o input devolve); "" nos campos opcionais.
 * Campos automáticos: whatsappMode 'auto', locale '' e timeZone '' → o backend calcula.
 */
export interface ClientFormValues {
  businessName: string
  category: string
  countryCode: string
  region: string
  city: string
  address: string
  phone: string
  whatsappMode: 'auto' | 'on' | 'off'
  email: string
  website: string
  instagram: string
  facebook: string
  tagline: string
  about: string
  /** includes: a composição, uma linha por componente. */
  services: Array<{ name: string; description: string; price: string; includes: string }>
  hoursEnabled: boolean
  hours: Array<{ day: Weekday; closed: boolean; ranges: TimeRange[] }>
  locale: string
  timeZone: string
  theme: {
    primary: string
    secondary: string
    accent: string
    mode: ThemeMode
    fontPair: FontPairCode
  }
  preferredTemplate: TemplateCode | ''
  notes: string
  amenities: Amenity[]
  showGoogleRating: boolean
  heroMediaEnabled: boolean
  galleryPhotosEnabled: boolean
  galleryVideosEnabled: boolean
  testimonials: Array<{ text: string; author: string; rating: number }>
  legalInfo: string
  /** null = cadastro novo em que a caixa não foi tocada: o backend decide pelo ramo. */
  servesAtCustomer: boolean | null
  deadWebsite: string
  googleHoursMissing: boolean
}

/** O textarea da composição → a lista, sem linhas vazias. */
export function includesToList(includes: string): string[] {
  return includes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/
const hex = z.string().regex(HEX_COLOR, 'Use o formato #rrggbb.')
const optionalHex = z.union([z.literal(''), hex])
const timeRange = z.object({
  open: z.string().regex(HH_MM, 'Use HH:mm.'),
  close: z.string().regex(HH_MM, 'Use HH:mm.'),
})

export const clientFormSchema = z.object({
  businessName: z.string().trim().min(1, 'Informe o nome do estabelecimento.').max(200),
  category: z.string().trim().min(1, 'Informe a categoria.').max(120),
  countryCode: z.string().length(2, 'Escolha o país.'),
  region: z.string().max(120),
  city: z.string().trim().min(1, 'Informe a cidade.').max(120),
  address: z.string().max(500),
  phone: z.string().trim().min(1, 'Informe o telefone.').max(40),
  whatsappMode: z.enum(['auto', 'on', 'off']),
  email: z.union([z.literal(''), z.email('E-mail inválido.')]),
  website: z.string().max(2048),
  deadWebsite: z.string().max(2048),
  instagram: z.string().max(300),
  facebook: z.string().max(300),
  tagline: z.string().max(200),
  about: z.string().max(5000),
  services: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Informe o nome.').max(SERVICE_NAME_MAX),
        description: z.string().max(500),
        price: z.string().max(SERVICE_PRICE_MAX, `No máximo ${SERVICE_PRICE_MAX} caracteres.`),
        includes: z
          .string()
          .refine((v) => includesToList(v).length <= INCLUDES_MAX, `No máximo ${INCLUDES_MAX} linhas.`)
          .refine(
            (v) => includesToList(v).every((line) => line.length <= INCLUDES_LINE_MAX),
            `No máximo ${INCLUDES_LINE_MAX} caracteres por linha.`,
          ),
      }),
    )
    .max(30, 'No máximo 30 itens.'),
  hoursEnabled: z.boolean(),
  hours: z.array(
    z.object({
      day: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']),
      closed: z.boolean(),
      ranges: z.array(timeRange).max(4),
    }),
  ),
  locale: z.string(),
  timeZone: z.string().max(64),
  theme: z.object({
    primary: hex,
    secondary: optionalHex,
    accent: optionalHex,
    mode: z.enum(['light', 'dark']),
    fontPair: z.enum(['moderna', 'elegante', 'classica', 'amigavel', 'forte', 'editorial']),
  }),
  preferredTemplate: z.union([z.literal(''), z.enum(['classico', 'moderno', 'minimal'])]),
  notes: z.string().max(5000),
  amenities: z.array(z.custom<Amenity>((value) => AMENITY_CODES.includes(value as Amenity))).max(40),
  showGoogleRating: z.boolean(),
  heroMediaEnabled: z.boolean(),
  galleryPhotosEnabled: z.boolean(),
  galleryVideosEnabled: z.boolean(),
  testimonials: z
    .array(
      z.object({
        text: z
          .string()
          .trim()
          .min(1, 'Escreva o depoimento.')
          .max(TESTIMONIAL_TEXT_MAX, `No máximo ${TESTIMONIAL_TEXT_MAX} caracteres.`),
        author: z
          .string()
          .trim()
          .min(1, 'Informe quem escreveu.')
          .max(TESTIMONIAL_AUTHOR_MAX, `No máximo ${TESTIMONIAL_AUTHOR_MAX} caracteres.`),
        rating: z.number().int().min(1, 'Dê uma nota de 1 a 5.').max(5, 'Dê uma nota de 1 a 5.'),
      }),
    )
    .max(TESTIMONIALS_MAX, `No máximo ${TESTIMONIALS_MAX} depoimentos.`),
  legalInfo: z.string().max(300, 'No máximo 300 caracteres.'),
  servesAtCustomer: z.boolean().nullable(),
  googleHoursMissing: z.boolean(),
})

const DEFAULT_RANGE: TimeRange = { open: '09:00', close: '18:00' }

export function emptyClientForm(countryCode = 'BR'): ClientFormValues {
  return {
    businessName: '',
    category: '',
    countryCode,
    region: '',
    city: '',
    address: '',
    phone: '',
    whatsappMode: 'auto',
    email: '',
    website: '',
    instagram: '',
    facebook: '',
    tagline: '',
    about: '',
    services: [],
    hoursEnabled: false,
    hours: WEEKDAYS.map(({ code }) => ({
      day: code,
      closed: code === 'SUN',
      ranges: [{ ...DEFAULT_RANGE }],
    })),
    locale: '',
    timeZone: '',
    theme: { primary: '#0f766e', secondary: '', accent: '', mode: 'light', fontPair: 'moderna' },
    preferredTemplate: '',
    notes: '',
    amenities: [],
    showGoogleRating: false,
    heroMediaEnabled: false,
    galleryPhotosEnabled: false,
    galleryVideosEnabled: false,
    testimonials: [],
    legalInfo: '',
    servesAtCustomer: null,
    deadWebsite: '',
    googleHoursMissing: false,
  }
}

export function clientToForm(client: Client): ClientFormValues {
  const hours = client.openingHours
  return {
    businessName: client.businessName,
    category: client.category,
    countryCode: client.countryCode,
    region: client.region ?? '',
    city: client.city,
    address: client.address ?? '',
    phone: client.phoneInternational,
    whatsappMode:
      client.whatsappEnabled === client.whatsappAuto ? 'auto' : client.whatsappEnabled ? 'on' : 'off',
    email: client.email ?? '',
    website: client.website ?? '',
    instagram: client.instagram ?? '',
    facebook: client.facebook ?? '',
    tagline: client.tagline ?? '',
    about: client.about ?? '',
    services: client.services.map((s) => ({
      name: s.name,
      description: s.description ?? '',
      price: s.price ?? '',
      includes: (s.includes ?? []).join('\n'),
    })),
    hoursEnabled: hours != null,
    hours: WEEKDAYS.map(({ code }) => {
      const ranges = hours?.[code] ?? []
      return {
        day: code,
        // Dia sem entrada ou com lista vazia = fechado; mantém um intervalo padrão para reabrir.
        closed: hours != null && ranges.length === 0,
        ranges: ranges.length > 0 ? ranges.map((r) => ({ ...r })) : [{ ...DEFAULT_RANGE }],
      }
    }),
    locale: client.localeAuto ? '' : client.locale,
    timeZone: client.timeZoneAuto ? '' : (client.timeZone ?? ''),
    theme: {
      primary: client.theme.primary,
      secondary: client.theme.secondary ?? '',
      accent: client.theme.accent ?? '',
      mode: client.theme.mode,
      fontPair: client.theme.fontPair,
    },
    preferredTemplate: client.preferredTemplate ?? '',
    notes: client.notes ?? '',
    amenities: [...(client.amenities ?? [])],
    showGoogleRating: client.showGoogleRating ?? false,
    heroMediaEnabled: client.heroMediaEnabled ?? false,
    galleryPhotosEnabled: client.galleryPhotosEnabled ?? false,
    galleryVideosEnabled: client.galleryVideosEnabled ?? false,
    testimonials: (client.testimonials ?? []).map((t) => ({ text: t.text, author: t.author, rating: t.rating })),
    legalInfo: client.legalInfo ?? '',
    servesAtCustomer: client.servesAtCustomer ?? false,
    deadWebsite: client.deadWebsite ?? '',
    googleHoursMissing: client.googleHoursMissing ?? false,
  }
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim())

export function formToPayload(values: ClientFormValues): ClientPayload {
  return {
    businessName: values.businessName.trim(),
    category: values.category.trim(),
    countryCode: values.countryCode,
    region: orNull(values.region),
    city: values.city.trim(),
    address: orNull(values.address),
    phone: values.phone.trim(),
    whatsappEnabled: values.whatsappMode === 'auto' ? null : values.whatsappMode === 'on',
    email: orNull(values.email),
    website: orNull(values.website),
    instagram: orNull(values.instagram),
    facebook: orNull(values.facebook),
    tagline: orNull(values.tagline),
    about: orNull(values.about),
    services: values.services.map((s) => ({
      name: s.name.trim(),
      description: orNull(s.description),
      price: orNull(s.price),
      includes: includesToList(s.includes),
    })),
    openingHours: values.hoursEnabled
      ? Object.fromEntries(values.hours.map((h) => [h.day, h.closed ? [] : h.ranges]))
      : null,
    locale: orNull(values.locale),
    timeZone: orNull(values.timeZone),
    theme: {
      primary: values.theme.primary.toLowerCase(),
      secondary: orNull(values.theme.secondary)?.toLowerCase() ?? null,
      accent: orNull(values.theme.accent)?.toLowerCase() ?? null,
      mode: values.theme.mode,
      fontPair: values.theme.fontPair,
    },
    preferredTemplate: values.preferredTemplate || null,
    notes: orNull(values.notes),
    amenities: values.amenities,
    showGoogleRating: values.showGoogleRating,
    heroMediaEnabled: values.heroMediaEnabled,
    galleryPhotosEnabled: values.galleryPhotosEnabled,
    galleryVideosEnabled: values.galleryVideosEnabled,
    testimonials: values.testimonials.map((t) => ({ text: t.text.trim(), author: t.author.trim(), rating: t.rating })),
    legalInfo: orNull(values.legalInfo),
    servesAtCustomer: values.servesAtCustomer,
    deadWebsite: orNull(values.deadWebsite),
    googleHoursMissing: values.googleHoursMissing,
  }
}

const TOP_LEVEL_FIELDS = new Set<string>([
  'businessName',
  'category',
  'countryCode',
  'region',
  'city',
  'address',
  'phone',
  'email',
  'website',
  'deadWebsite',
  'instagram',
  'facebook',
  'tagline',
  'about',
  'services',
  'locale',
  'timeZone',
  'theme',
  'preferredTemplate',
  'notes',
  'amenities',
  'testimonials',
  'legalInfo',
])

/**
 * Chave de erro do backend → caminho do react-hook-form.
 * "services[0].name" → "services.0.name"; "openingHours[MON][0].close" → "hours.0.ranges.0.close".
 * "services[0].includes[2]" → "services.0.includes": a composição é um campo só.
 * null = não é um campo do formulário (vira erro geral).
 */
export function serverErrorPath(key: string, values: ClientFormValues): string | null {
  const hours = /^openingHours\[(\w+)]\[(\d+)]\.(open|close)$/.exec(key)
  if (hours) {
    const index = values.hours.findIndex((h) => h.day === hours[1])
    return index >= 0 ? `hours.${index}.ranges.${hours[2]}.${hours[3]}` : null
  }
  const path = key.replace(/(\.includes)\[\d+]$/, '$1').replace(/\[(\d+)]/g, '.$1')
  return TOP_LEVEL_FIELDS.has(path.split('.')[0]) ? path : null
}
