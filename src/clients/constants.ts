import type { ClientStatus, FontPairCode, TemplateCode, Weekday, Amenity } from '../api/clients'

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

/** Comodidades por grupo, na ordem da vitrine (rótulos como na aba "Sobre" do Google Maps). */
export const AMENITY_GROUPS: ReadonlyArray<{
  code: string
  label: string
  items: ReadonlyArray<{ code: Amenity; label: string }>
}> = [
  {
    code: 'SERVICE',
    label: 'Opções de serviço',
    items: [
      { code: 'DINE_IN', label: 'Refeição no local' },
      { code: 'TAKEOUT', label: 'Para viagem' },
      { code: 'DELIVERY', label: 'Entrega' },
      { code: 'CURBSIDE_PICKUP', label: 'Retirada na porta' },
      { code: 'RESERVATIONS', label: 'Aceita reservas' },
    ],
  },
  {
    code: 'MENU',
    label: 'No cardápio',
    items: [
      { code: 'BREAKFAST', label: 'Café da manhã' },
      { code: 'BRUNCH', label: 'Brunch' },
      { code: 'LUNCH', label: 'Almoço' },
      { code: 'DINNER', label: 'Jantar' },
      { code: 'COFFEE', label: 'Café' },
      { code: 'DESSERT', label: 'Sobremesas' },
      { code: 'VEGETARIAN', label: 'Opções vegetarianas' },
      { code: 'BEER', label: 'Cerveja' },
      { code: 'WINE', label: 'Vinho' },
      { code: 'COCKTAILS', label: 'Drinques' },
      { code: 'KIDS_MENU', label: 'Cardápio infantil' },
    ],
  },
  {
    code: 'PLACE',
    label: 'Ambiente',
    items: [
      { code: 'OUTDOOR_SEATING', label: 'Mesas ao ar livre' },
      { code: 'LIVE_MUSIC', label: 'Música ao vivo' },
      { code: 'GOOD_FOR_CHILDREN', label: 'Bom para crianças' },
      { code: 'GOOD_FOR_GROUPS', label: 'Bom para grupos' },
      { code: 'PETS_ALLOWED', label: 'Aceita pets' },
      { code: 'RESTROOM', label: 'Banheiro' },
    ],
  },
  {
    code: 'ACCESSIBILITY',
    label: 'Acessibilidade',
    items: [
      { code: 'WHEELCHAIR_ENTRANCE', label: 'Entrada acessível para cadeira de rodas' },
      { code: 'WHEELCHAIR_PARKING', label: 'Estacionamento acessível' },
      { code: 'WHEELCHAIR_RESTROOM', label: 'Banheiro acessível' },
      { code: 'WHEELCHAIR_SEATING', label: 'Assentos acessíveis' },
    ],
  },
  {
    code: 'PAYMENT',
    label: 'Pagamento',
    items: [
      { code: 'CREDIT_CARD', label: 'Cartão de crédito' },
      { code: 'DEBIT_CARD', label: 'Cartão de débito' },
      { code: 'NFC', label: 'Pagamento por aproximação' },
      { code: 'CASH_ONLY', label: 'Somente dinheiro' },
    ],
  },
  {
    code: 'PARKING',
    label: 'Estacionamento',
    items: [
      { code: 'FREE_PARKING', label: 'Estacionamento gratuito' },
      { code: 'PAID_PARKING', label: 'Estacionamento pago' },
      { code: 'STREET_PARKING', label: 'Estacionamento na rua' },
      { code: 'VALET_PARKING', label: 'Manobrista' },
    ],
  },
]

/** Todos os códigos de comodidade (validação do formulário). */
export const AMENITY_CODES: ReadonlyArray<Amenity> = AMENITY_GROUPS.flatMap((g) => g.items.map((i) => i.code))

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
