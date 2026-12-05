import type { ClientStatus, FontPairCode, TemplateCode, Weekday, Amenity, AmenityFamily } from '../api/clients'

/** Lista curada (HANDOFF §4.2). O campo aceita texto livre; isto é só sugestão. */
export const CATEGORIES = [
  'Restaurante',
  'Pizzaria',
  'Hamburgueria',
  'Padaria',
  'Cafeteria',
  'Sorveteria',
  'Barbearia',
  'Salão de beleza',
  'Cabeleireiro',
  'Manicure',
  'Academia',
  'Dentista',
  'Clínica veterinária',
  'Pet shop',
  'Oficina mecânica',
  'Lava-rápido',
  'Floricultura',
  'Loja de roupas',
  'Imobiliária',
  'Contabilidade',
  'Advocacia',
  'Eletricista',
  'Encanador',
] as const

export const FONT_PAIRS: ReadonlyArray<{ code: FontPairCode; label: string; heading: string; body: string }> = [
  { code: 'moderna', label: 'Moderna', heading: 'Poppins', body: 'Inter' },
  { code: 'elegante', label: 'Elegante', heading: 'Playfair Display', body: 'Lato' },
  { code: 'classica', label: 'Clássica', heading: 'Merriweather', body: 'Open Sans' },
  { code: 'amigavel', label: 'Amigável', heading: 'Nunito', body: 'Nunito' },
  { code: 'forte', label: 'Forte', heading: 'Montserrat', body: 'Open Sans' },
  { code: 'editorial', label: 'Editorial', heading: 'DM Serif Display', body: 'DM Sans' },
]

export const TEMPLATES: ReadonlyArray<{ code: TemplateCode; label: string; hint: string }> = [
  { code: 'classico', label: 'Clássico', hint: 'Hero com foto, serviços em lista, horário e contato' },
  { code: 'moderno', label: 'Moderno', hint: 'Hero dividido, cards de serviço, chamada forte' },
  { code: 'minimal', label: 'Minimal', hint: 'Página única, tipografia grande — o melhor sem foto' },
]

export function templateLabel(code: TemplateCode): string {
  return TEMPLATES.find((t) => t.code === code)?.label ?? code
}

export const WEEKDAYS: ReadonlyArray<{ code: Weekday; label: string; short: string }> = [
  { code: 'MON', label: 'Segunda', short: 'Seg' },
  { code: 'TUE', label: 'Terça', short: 'Ter' },
  { code: 'WED', label: 'Quarta', short: 'Qua' },
  { code: 'THU', label: 'Quinta', short: 'Qui' },
  { code: 'FRI', label: 'Sexta', short: 'Sex' },
  { code: 'SAT', label: 'Sábado', short: 'Sáb' },
  { code: 'SUN', label: 'Domingo', short: 'Dom' },
]

export const LOCALE_LABELS: Record<string, string> = {
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  es: 'Espanhol',
  en: 'Inglês',
  fr: 'Francês',
  de: 'Alemão',
  it: 'Italiano',
  pl: 'Polonês',
}

export const SUPPORTED_LOCALES = Object.keys(LOCALE_LABELS)

export const STATUS_LABELS: Record<ClientStatus, string> = {
  NOVO: 'Novo',
  VITRINE_GERADA: 'Vitrine gerada',
  NA_FILA: 'Na fila',
  ENVIADO: 'Enviado',
  RESPONDEU: 'Respondeu',
  AMOSTRA_ACEITA: 'Amostra aceita',
  VIDEO_ENVIADO: 'Vídeo enviado',
  FECHADO: 'Fechado',
  RECUSOU: 'Recusou',
  SEM_RESPOSTA: 'Sem resposta',
  SEM_WHATSAPP: 'WhatsApp não disponível',
}

export const PHONE_TYPE_LABELS: Record<string, string> = {
  MOBILE: 'Celular',
  FIXED_LINE: 'Fixo',
  FIXED_LINE_OR_MOBILE: 'Fixo ou celular',
  VOIP: 'VoIP',
  TOLL_FREE: 'Gratuito (0800)',
}

export interface Palette {
  name: string
  primary: string
  secondary: string
  accent: string
}

const GENERIC_PALETTES: Palette[] = [
  { name: 'Verde-petróleo', primary: '#0f766e', secondary: '#134e4a', accent: '#f59e0b' },
  { name: 'Azul confiança', primary: '#1d4ed8', secondary: '#1e293b', accent: '#facc15' },
  { name: 'Grafite', primary: '#27272a', secondary: '#52525b', accent: '#e11d48' },
]

/**
 * Atalhos por categoria (HANDOFF §4.3: "paletas sugeridas, não obrigatório").
 * Todas com texto branco legível (≥ 4.5:1) sobre a primária.
 */
const PALETTES_BY_CATEGORY: Record<string, Palette[]> = {
  padaria: [
    { name: 'Trigo', primary: '#92400e', secondary: '#78350f', accent: '#fbbf24' },
    { name: 'Café com leite', primary: '#6b4f3a', secondary: '#3f2d20', accent: '#e9c46a' },
  ],
  cafeteria: [
    { name: 'Espresso', primary: '#4a3326', secondary: '#2b1d14', accent: '#d4a373' },
    { name: 'Menta', primary: '#166534', secondary: '#14532d', accent: '#fde68a' },
  ],
  restaurante: [
    { name: 'Tomate', primary: '#b91c1c', secondary: '#7f1d1d', accent: '#facc15' },
    { name: 'Oliva', primary: '#4d6b2f', secondary: '#33461f', accent: '#f4a261' },
  ],
  pizzaria: [
    { name: 'Forno a lenha', primary: '#b91c1c', secondary: '#14532d', accent: '#fbbf24' },
  ],
  hamburgueria: [
    { name: 'Brasa', primary: '#c2410c', secondary: '#1c1917', accent: '#facc15' },
  ],
  sorveteria: [
    { name: 'Morango', primary: '#be185d', secondary: '#831843', accent: '#67e8f9' },
  ],
  barbearia: [
    { name: 'Navalha', primary: '#1f2937', secondary: '#111827', accent: '#d4a017' },
    { name: 'Couro', primary: '#7c2d12', secondary: '#1c1917', accent: '#e5c07b' },
  ],
  'salão de beleza': [
    { name: 'Rosé', primary: '#9d174d', secondary: '#500724', accent: '#f9a8d4' },
    { name: 'Lavanda', primary: '#6d28d9', secondary: '#3b0764', accent: '#f0abfc' },
  ],
  academia: [
    { name: 'Energia', primary: '#111827', secondary: '#1f2937', accent: '#84cc16' },
    { name: 'Laranja', primary: '#c2410c', secondary: '#1c1917', accent: '#fde047' },
  ],
  dentista: [
    { name: 'Clínico', primary: '#0369a1', secondary: '#0c4a6e', accent: '#5eead4' },
  ],
  'clínica veterinária': [
    { name: 'Cuidado', primary: '#0f766e', secondary: '#115e59', accent: '#fb923c' },
  ],
  'pet shop': [
    { name: 'Brincalhão', primary: '#7c3aed', secondary: '#4c1d95', accent: '#fde047' },
  ],
  'oficina mecânica': [
    { name: 'Graxa', primary: '#1e3a8a', secondary: '#172554', accent: '#f97316' },
  ],
  floricultura: [
    { name: 'Jardim', primary: '#15803d', secondary: '#14532d', accent: '#f472b6' },
  ],
  advocacia: [
    { name: 'Tradição', primary: '#1e3a5f', secondary: '#0f172a', accent: '#c9a227' },
  ],
  contabilidade: [
    { name: 'Sóbrio', primary: '#1e40af', secondary: '#1e293b', accent: '#10b981' },
  ],
}

export function palettesFor(category: string): Palette[] {
  const key = category.trim().toLowerCase()
  return [...(PALETTES_BY_CATEGORY[key] ?? []), ...GENERIC_PALETTES]
}

/** Todos os códigos de comodidade (validação do formulário; o que aparece vem de /api/amenities). */
export const AMENITY_CODES: ReadonlyArray<Amenity> = [
  'DINE_IN',
  'TAKEOUT',
  'DELIVERY',
  'CURBSIDE_PICKUP',
  'RESERVATIONS',
  'IN_STORE_PICKUP',
  'ONLINE_SALES',
  'EXCHANGES',
  'APPOINTMENTS',
  'WALK_INS',
  'HOME_SERVICE',
  'ONLINE_SERVICE',
  'EMERGENCY',
  'PICKUP_AND_DELIVERY',
  'FREE_ESTIMATE',
  'WARRANTY',
  'TRIAL_CLASS',
  'PERSONAL_TRAINER',
  'GROUP_CLASSES',
  'BREAKFAST',
  'BRUNCH',
  'LUNCH',
  'DINNER',
  'COFFEE',
  'DESSERT',
  'VEGETARIAN',
  'BEER',
  'WINE',
  'COCKTAILS',
  'KIDS_MENU',
  'OUTDOOR_SEATING',
  'LIVE_MUSIC',
  'GOOD_FOR_CHILDREN',
  'GOOD_FOR_GROUPS',
  'KIDS_AREA',
  'PETS_ALLOWED',
  'FITTING_ROOM',
  'WAITING_ROOM',
  'LOCKER_ROOM',
  'RESTROOM',
  'WIFI',
  'AIR_CONDITIONING',
  'WHEELCHAIR_ENTRANCE',
  'WHEELCHAIR_PARKING',
  'WHEELCHAIR_RESTROOM',
  'WHEELCHAIR_SEATING',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'NFC',
  'PIX',
  'INSTALLMENTS',
  'HEALTH_PLANS',
  'CASH_ONLY',
  'FREE_PARKING',
  'PAID_PARKING',
  'STREET_PARKING',
  'VALET_PARKING',
]

/** O tipo de negócio, como aparece na dica do formulário. */
export const FAMILY_LABELS: Record<AmenityFamily, string> = {
  FOOD: 'comida',
  RETAIL: 'loja',
  BEAUTY: 'beleza',
  HEALTH: 'saúde',
  FITNESS: 'academia',
  PET: 'pet',
  AUTO: 'automotivo',
  OFFICE: 'escritório',
  HOME_SERVICES: 'serviços em casa',
  OTHER: 'outros negócios',
}

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Fotos e vídeos da vitrine (fundo do topo e galeria). Os mesmos limites do backend. */
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']
export const MEDIA_MAX_GALLERY_PHOTOS = 8
export const MEDIA_MAX_GALLERY_VIDEOS = 3
/** O fundo usa os primeiros 20 s do vídeo; a galeria, os primeiros 30 s. */
export const HERO_VIDEO_SECONDS = 20
export const GALLERY_VIDEO_SECONDS = 30

/** "O que dizem os clientes": iguais aos limites do backend (Testimonial e ClientRequest). */
export const TESTIMONIALS_MAX = 6
export const TESTIMONIAL_TEXT_MAX = 400
export const TESTIMONIAL_AUTHOR_MAX = 60
