import { api } from './client'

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
  price?: string | null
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
}

export interface ClientListParams {
  q?: string
  status?: ClientStatus | ''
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
