import { api } from './client'

export type SearchStatus = 'RUNNING' | 'DONE' | 'FAILED'
/** DEAD = o Google tem o link, mas o domínio não existe mais. */
export type WebsiteKind = 'NONE' | 'SOCIAL' | 'DEAD' | 'SITE'
export type KnownStatus = 'VISTO' | 'DESCARTADO' | 'IMPORTADO' | 'CONTATADO'
/** SIMPLES = uma consulta (até 60); GRADE = a cidade inteira, em células (fase 8). */
export type SearchMode = 'SIMPLES' | 'GRADE'

export interface SearchFilters {
  semSite: boolean | null
  comTelefone: boolean | null
  notaMin: number | null
  minAvaliacoes: number | null
}

export interface SearchInput {
  countryCode: string
  region: string | null
  city: string
  district: string | null
  categoryLabel: string
  /** null = texto livre (sem includedType). */
  placesType: string | null
  filters: SearchFilters
  mode: SearchMode
  /** GRADE: o teto confirmado na estimativa (requisições de busca). */
  requestBudget: number | null
}

/** POST /api/searches/estimate: a grade e quanto ela pode custar, antes de executar. */
export interface SearchEstimate {
  formattedAddress: string
  widthKm: number
  heightKm: number
  initialCells: number
  cellKm: number
  /** Uma página por célula. */
  minRequests: number
  /** Três páginas por célula, sem dividir nenhuma. */
  maxWithoutSplit: number
  /** O dobro (para dividir as áreas cheias), até o que sobra no mês. */
  suggestedBudget: number
  remainingThisMonth: number
  monthlyLimit: number
  /** A cidade veio do cache: não gastou consulta de Geocoding agora. */
  geocodingCached: boolean
  maxDepth: number
}

export interface Search {
  id: string
  countryCode: string
  countryName: string | null
  region: string | null
  city: string
  district: string | null
  categoryLabel: string
  placesType: string | null
  textQuery: string
  filters: SearchFilters | null
  status: SearchStatus
  requestsUsed: number
  resultsCount: number
  importedCount: number
  /** Com o site fora do ar e ainda não importados nem descartados. */
  deadSites: number
  /** Sem site e com a ficha do Google sem horário, ainda não importados nem descartados. */
  withoutHours: number
  /** FAILED: o motivo; DONE: aviso de parada no meio (ex.: cota). */
  error: string | null
  createdAt: string
  finishedAt: string | null
  mode: SearchMode
  requestBudget: number | null
  /** GRADE: células previstas até agora (cada divisão soma 4), feitas e divididas. */
  cellsPlanned: number
  cellsDone: number
  cellsSplit: number
  /** Quantos o Google devolveu de outra cidade (ficaram de fora da lista). */
  outsideCity: number
  /** As cidades desses resultados, com quantos em cada uma (as 5 maiores). */
  outsideCities: Array<{ name: string; count: number }>
  /** A verificação na web desta busca (null na lista de buscas). */
  webCheck: WebCheckProgress | null
}

/** NO_KEY = faltam as chaves no .env (TAVILY_API_KEY e EXA_API_KEY); OFF = limite 0 em Configurações. */
export type WebCheckState = 'NO_KEY' | 'OFF' | 'ON'

/** Quem responde a verificação na web: a Tavily e, quando ela está sem créditos ou no limite, a Exa. */
export type WebProvider = 'TAVILY' | 'EXA'

/** Verificação na web: site e redes de quem não os ligou à ficha do Maps. */
export interface WebCheckProgress {
  state: WebCheckState
  running: boolean
  checked: number
  /** Parecem não ter site e ainda não foram verificados. */
  pending: number
  /** Com site achado na web, com certeza. */
  sites: number
  /** Com algum endereço que pode ser de outro. */
  toConfirm: number
  /** Por que parou (chave, créditos, limite, rede). */
  error: string | null
  /** Verificados pela Exa, a reserva da Tavily. */
  byExa: number
  /** Quem responde a próxima verificação (null = desligada). */
  via: WebProvider | null
}

/** sure = a página tem o telefone ou a cidade dele; senão, é para conferir. */
export interface WebLink {
  url: string
  sure: boolean
}

export type WebLinkKind = 'WEBSITE' | 'INSTAGRAM' | 'FACEBOOK'

export interface WebFindings {
  website: WebLink | null
  instagram: WebLink | null
  facebook: WebLink | null
  checkedAt: string
}

/** O que já aconteceu com o negócio antes desta busca. */
export interface KnownPlace {
  status: KnownStatus
  since: string
  clientId: string | null
}

export interface SearchResult {
  id: string
  placeId: string
  displayName: string
  formattedAddress: string | null
  phone: string | null
  phoneType: string | null
  whatsappLikely: boolean
  websiteUri: string | null
  websiteKind: WebsiteKind
  rating: number | null
  ratingCount: number | null
  primaryType: string | null
  googleMapsUri: string | null
  /** A ficha do Google não mostra o horário. */
  withoutHours: boolean
  score: number
  discarded: boolean
  importedClientId: string | null
  doNotContact: boolean
  known: KnownPlace | null
  /** null = não verificado na web. */
  web: WebFindings | null
}

export interface PlaceType {
  label: string
  type: string
}

export interface ImportOutcome {
  resultId: string
  businessName: string | null
  clientId: string | null
  alreadyImported: boolean
  error: string | null
}

export interface MapsUsage {
  /** "2026-11" (mês de cobrança do Google, horário do Pacífico). */
  month: string
  used: number
  freeTier: number
  limit: number
  hardLimit: number
  remaining: number
  estimatedCostUsd: number
  blocked: boolean
  resetsAt: string
  keyConfigured: boolean
  /** Geocoding (achar o retângulo da cidade na cobertura total): outro SKU, outra faixa grátis. */
  geocodingUsed: number
  geocodingFreeTier: number
  geocodingLimit: number
  /** Detalhes do lugar (comodidades e nota): 1 por cliente importado. */
  detailsUsed: number
  detailsFreeTier: number
  detailsLimit: number
  /** Verificação na web (Tavily): 1 por resultado que parece não ter site. */
  webUsed: number
  webFreeTier: number
  webLimit: number
  webState: WebCheckState
  /** Exa, a reserva da Tavily: entra quando os créditos dela acabam ou ela chega ao limite local. */
  exaUsed: number
  exaFreeTier: number
  exaLimit: number
  exaConfigured: boolean
  /** Quem responde a próxima verificação (null = desligada). */
  webVia: WebProvider | null
}

export const USAGE_KEY = ['usage', 'maps'] as const

export async function createSearch(input: SearchInput): Promise<Search> {
  const { data } = await api.post<Search>('/api/searches', input)
  return data
}

export async function estimateSearch(input: SearchInput): Promise<SearchEstimate> {
  const { data } = await api.post<SearchEstimate>('/api/searches/estimate', input)
  return data
}

export async function listSearches(): Promise<Search[]> {
  const { data } = await api.get<Search[]>('/api/searches')
  return data
}

export async function getSearch(id: string): Promise<Search> {
  const { data } = await api.get<Search>(`/api/searches/${id}`)
  return data
}

export interface ResultQuery {
  semSite?: boolean
  comTelefone?: boolean
  notaMin?: number | null
  minAvaliacoes?: number | null
  semHorario?: boolean
  descartados?: boolean
}

export async function fetchResults(id: string, query: ResultQuery = {}): Promise<SearchResult[]> {
  const params = Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== false && v !== ''),
  )
  const { data } = await api.get<SearchResult[]>(`/api/searches/${id}/results`, { params })
  return data
}

export async function importResult(searchId: string, resultId: string): Promise<{ clientId: string; alreadyImported: boolean }> {
  const { data } = await api.post<{ clientId: string; alreadyImported: boolean }>(
    `/api/searches/${searchId}/results/${resultId}/import`,
  )
  return data
}

export async function importResults(
  searchId: string,
  resultIds: string[],
): Promise<{ imported: ImportOutcome[]; skipped: ImportOutcome[] }> {
  const { data } = await api.post<{ imported: ImportOutcome[]; skipped: ImportOutcome[] }>(
    `/api/searches/${searchId}/results/import`,
    { resultIds },
  )
  return data
}

export async function discardResult(resultId: string, discarded = true): Promise<SearchResult> {
  const { data } = await api.post<SearchResult>(`/api/search-results/${resultId}/discard`, { discarded })
  return data
}

/** Verifica na web os que faltam; o andamento vem em getSearch. */
export async function requestWebCheck(searchId: string): Promise<Search> {
  const { data } = await api.post<Search>(`/api/searches/${searchId}/web-check`)
  return data
}

/** "É dele" / "Não é dele" num endereço achado na web. */
export async function decideWebLink(resultId: string, kind: WebLinkKind, mine: boolean): Promise<SearchResult> {
  const { data } = await api.post<SearchResult>(`/api/search-results/${resultId}/web-link`, { kind, mine })
  return data
}

export async function fetchPlaceTypes(): Promise<PlaceType[]> {
  const { data } = await api.get<PlaceType[]>('/api/place-types')
  return data
}

export async function fetchMapsUsage(): Promise<MapsUsage> {
  const { data } = await api.get<MapsUsage>('/api/usage/maps')
  return data
}
