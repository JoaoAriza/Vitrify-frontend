import { api } from './client'
import type { WebLink } from './searches'

export type ClientStatus =
  | 'NOVO'
  | 'VITRINE_GERADA'
  | 'NA_FILA'
  | 'ENVIADO'
  | 'RESPONDEU'
  | 'AMOSTRA_ACEITA'
  | 'VIDEO_ENVIADO'
  | 'FECHADO'
  | 'RECUSOU'
  | 'SEM_RESPOSTA'
  | 'SEM_WHATSAPP'

export type ClientSource = 'MAPS' | 'MANUAL'
export type TemplateCode = 'classico' | 'moderno' | 'minimal'
export type ThemeMode = 'light' | 'dark'
export type FontPairCode = 'moderna' | 'elegante' | 'classica' | 'amigavel' | 'forte' | 'editorial'
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'

export interface TimeRange {
  open: string
  close: string
}

export interface ServiceItem {
  name: string
  description?: string | null
  /** Mais de um preço vai separado por "|": a vitrine mostra um por linha. */
  price?: string | null
  /** A composição: o que a lavagem faz, o que vem no hambúrguer. */
  includes?: string[]
}

/** "O que dizem os clientes": digitado no cadastro (nunca das avaliações do Google). */
export interface Testimonial {
  text: string
  author: string
  /** 1 a 5. */
  rating: number
}

export interface Theme {
  primary: string
  secondary?: string | null
  accent?: string | null
  mode: ThemeMode
  fontPair: FontPairCode
}

export interface ContrastReport {
  onPrimary: string
  primaryRatio: number
  onSecondary: string | null
  onAccent: string | null
  warnings: string[]
}

/** Comodidades (aba "Sobre" do Google): os códigos do backend (Amenity). */
export type Amenity =
  | 'DINE_IN'
  | 'TAKEOUT'
  | 'DELIVERY'
  | 'CURBSIDE_PICKUP'
  | 'RESERVATIONS'
  | 'IN_STORE_PICKUP'
  | 'ONLINE_SALES'
  | 'EXCHANGES'
  | 'APPOINTMENTS'
  | 'WALK_INS'
  | 'HOME_SERVICE'
  | 'ONLINE_SERVICE'
  | 'EMERGENCY'
  | 'PICKUP_AND_DELIVERY'
  | 'FREE_ESTIMATE'
  | 'WARRANTY'
  | 'TRIAL_CLASS'
  | 'PERSONAL_TRAINER'
  | 'GROUP_CLASSES'
  | 'BREAKFAST'
  | 'BRUNCH'
  | 'LUNCH'
  | 'DINNER'
  | 'COFFEE'
  | 'DESSERT'
  | 'VEGETARIAN'
  | 'BEER'
  | 'WINE'
  | 'COCKTAILS'
  | 'KIDS_MENU'
  | 'OUTDOOR_SEATING'
  | 'LIVE_MUSIC'
  | 'GOOD_FOR_CHILDREN'
  | 'GOOD_FOR_GROUPS'
  | 'KIDS_AREA'
  | 'PETS_ALLOWED'
  | 'FITTING_ROOM'
  | 'WAITING_ROOM'
  | 'LOCKER_ROOM'
  | 'RESTROOM'
  | 'WIFI'
  | 'AIR_CONDITIONING'
  | 'WHEELCHAIR_ENTRANCE'
  | 'WHEELCHAIR_PARKING'
  | 'WHEELCHAIR_RESTROOM'
  | 'WHEELCHAIR_SEATING'
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'NFC'
  | 'PIX'
  | 'INSTALLMENTS'
  | 'HEALTH_PLANS'
  | 'CASH_ONLY'
  | 'FREE_PARKING'
  | 'PAID_PARKING'
  | 'STREET_PARKING'
  | 'VALET_PARKING'

/** Tipo de negócio (pela categoria): decide quais comodidades aparecem. */
export type AmenityFamily =
  | 'FOOD'
  | 'RETAIL'
  | 'BEAUTY'
  | 'HEALTH'
  | 'FITNESS'
  | 'PET'
  | 'AUTO'
  | 'OFFICE'
  | 'HOME_SERVICES'
  | 'OTHER'

/** GET /api/amenities?category=: as comodidades do tipo de negócio, por grupo, com rótulo. */
export interface AmenityCatalog {
  family: AmenityFamily
  groups: Array<{ code: string; label: string; items: Array<{ code: Amenity; label: string }> }>
}

export interface Client {
  id: string
  source: ClientSource
  placeId: string | null
  businessName: string
  category: string
  countryCode: string
  region: string | null
  city: string
  address: string | null
  phoneE164: string
  phoneInternational: string
  phoneType: string | null
  whatsappEnabled: boolean
  /** O que o tipo do telefone sugere; diferente de whatsappEnabled = foi forçado. */
  whatsappAuto: boolean
  email: string | null
  website: string | null
  instagram: string | null
  facebook: string | null
  tagline: string | null
  about: string | null
  services: ServiceItem[]
  openingHours: Partial<Record<Weekday, TimeRange[]>> | null
  locale: string
  localeAuto: boolean
  timeZone: string | null
  timeZoneAuto: boolean
  theme: Theme
  themeContrast: ContrastReport
  preferredTemplate: TemplateCode | null
  hasPhoto: boolean
  /** Telefone ou place_id na lista "não contatar". */
  doNotContact: boolean
  notes: string | null
  status: ClientStatus
  createdAt: string
  updatedAt: string
  amenities: Amenity[]
  /** Do Google, só leitura (vem da importação). */
  googleRating: number | null
  googleRatingCount: number | null
  googleMapsUri: string | null
  /** A vitrine mostra a nota do Google (com o link para as avaliações). */
  showGoogleRating: boolean
  /** Partes da vitrine com mídia: valem ao salvar o cadastro; a mídia sobe na hora. */
  heroMediaEnabled: boolean
  galleryPhotosEnabled: boolean
  galleryVideosEnabled: boolean
  /** Fundo do topo primeiro, depois a galeria na ordem de envio. */
  media: MediaItem[]
  /** Na ordem em que a vitrine mostra; vazio = a vitrine fica sem essa parte. */
  testimonials: Testimonial[]
  /** Razão social, CNPJ/NIF/VAT, registro: no rodapé e no aviso de privacidade da vitrine. */
  legalInfo: string | null
  /** Vai até o cliente e não recebe ninguém no local (eletricista, encanador…). */
  servesAtCustomer: boolean
  /** O link que está no Google e leva a um domínio que não existe mais: o primeiro contato avisa disso. */
  deadWebsite: string | null
  /** A ficha do Google não mostra o horário (o daqui pode estar preenchido): o primeiro contato avisa disso. */
  googleHoursMissing: boolean
}

export interface ClientSummary {
  id: string
  source: ClientSource
  businessName: string
  category: string
  city: string
  countryCode: string
  phoneInternational: string
  whatsappEnabled: boolean
  hasPhoto: boolean
  status: ClientStatus
  /** Desde quando está nesse status: a data do que levou a ele (vitrine, envio, resultado…). */
  statusSince: string
  updatedAt: string
}

export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

/** Corpo de criação/edição. null nos campos automáticos = o backend calcula. */
export interface ClientPayload {
  businessName: string
  category: string
  countryCode: string
  region: string | null
  city: string
  address: string | null
  phone: string
  whatsappEnabled: boolean | null
  email: string | null
  website: string | null
  instagram: string | null
  facebook: string | null
  tagline: string | null
  about: string | null
  services: ServiceItem[]
  openingHours: Partial<Record<Weekday, TimeRange[]>> | null
  locale: string | null
  timeZone: string | null
  theme: Theme
  preferredTemplate: TemplateCode | null
  notes: string | null
  amenities: Amenity[]
  showGoogleRating: boolean
  heroMediaEnabled: boolean
  galleryPhotosEnabled: boolean
  galleryVideosEnabled: boolean
  testimonials: Testimonial[]
  legalInfo: string | null
  /** null = o backend decide pelo ramo (eletricista e encanador vão até o cliente). */
  servesAtCustomer: boolean | null
  /** null = a mensagem normal. */
  deadWebsite: string | null
  googleHoursMissing: boolean
}

export interface ClientListParams {
  q?: string
  status?: ClientStatus | ''
  /** No status atual desde [since, until), instantes ISO-8601. */
  since?: string
  until?: string
  page?: number
  size?: number
}

export async function fetchAmenityCatalog(category: string): Promise<AmenityCatalog> {
  const { data } = await api.get<AmenityCatalog>('/api/amenities', { params: { category } })
  return data
}

export async function listClients(params: ClientListParams): Promise<Page<ClientSummary>> {
  const { data } = await api.get<Page<ClientSummary>>('/api/clients', {
    params: {
      q: params.q || undefined,
      status: params.status || undefined,
      since: params.since || undefined,
      until: params.until || undefined,
      page: params.page ?? 0,
      size: params.size ?? 20,
    },
  })
  return data
}

export async function getClient(id: string): Promise<Client> {
  const { data } = await api.get<Client>(`/api/clients/${id}`)
  return data
}

export async function createClient(payload: ClientPayload): Promise<Client> {
  const { data } = await api.post<Client>('/api/clients', payload)
  return data
}

export async function updateClient(id: string, payload: ClientPayload): Promise<Client> {
  const { data } = await api.put<Client>(`/api/clients/${id}`, payload)
  return data
}

/**
 * "Buscar no Google" (1 consulta de detalhes): a nota já volta gravada no cliente; as comodidades
 * não — entram no formulário para conferir e salvar.
 */
export async function fetchGoogleDetails(id: string): Promise<{ client: Client; amenities: Amenity[] }> {
  const { data } = await api.post<{ client: Client; amenities: Amenity[] }>(`/api/clients/${id}/google-details`)
  return data
}

/** O que a web disse do cliente; reused = da última verificação, sem gastar outra. */
export interface ClientWebFindings {
  website: WebLink | null
  instagram: WebLink | null
  facebook: WebLink | null
  reused: boolean
}

/** "Buscar site e redes na web": só mostra; nada é gravado no cadastro. */
export async function findClientOnWeb(id: string): Promise<ClientWebFindings> {
  const { data } = await api.post<ClientWebFindings>(`/api/clients/${id}/web-check`)
  return data
}

export async function deleteClient(id: string): Promise<void> {
  await api.delete(`/api/clients/${id}`)
}

export async function uploadPhoto(id: string, file: File): Promise<Client> {
  const form = new FormData()
  form.append('photo', file)
  const { data } = await api.post<Client>(`/api/clients/${id}/photo`, form)
  return data
}

export async function removePhoto(id: string): Promise<Client> {
  const { data } = await api.delete<Client>(`/api/clients/${id}/photo`)
  return data
}

/** A versão (updatedAt) na URL faz o navegador buscar a foto nova depois de uma troca. */
export function photoUrl(id: string, version: string): string {
  return `/api/clients/${id}/photo?v=${encodeURIComponent(version)}`
}

/** Fundo do topo (1 foto ou vídeo) ou item da galeria (até 8 fotos e 3 vídeos). */
export type MediaSlot = 'HERO' | 'GALLERY'
export type MediaKind = 'PHOTO' | 'VIDEO'

export interface MediaItem {
  id: string
  slot: MediaSlot
  kind: MediaKind
  width: number
  height: number
  /** Só vídeo: duração depois do corte (o fundo usa até 20 s; a galeria, até 30 s). */
  durationMs: number | null
  url: string
  /** Só vídeo: a capa (um quadro do vídeo). */
  posterUrl: string | null
}

/**
 * Envia uma foto ou um vídeo. O vídeo é convertido no servidor (MP4 sem som, até 1280 px):
 * por isso o prazo longo — o upload em si é rápido (mesmo PC), a conversão leva segundos.
 */
export async function uploadMedia(
  id: string,
  slot: MediaSlot,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<Client> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<Client>(`/api/clients/${id}/media`, form, {
    params: { slot },
    timeout: 10 * 60_000,
    onUploadProgress: (event) => {
      if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
    },
  })
  return data
}

export async function removeMedia(id: string, mediaId: string): Promise<Client> {
  const { data } = await api.delete<Client>(`/api/clients/${id}/media/${mediaId}`)
  return data
}
