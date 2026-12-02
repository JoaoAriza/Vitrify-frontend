import { api } from './client'
import type { SentContact } from './contacts'

/** Faixa de preço de um nível em um país. */
export interface TierPrice {
  tier: number
  setupMin: number
  setupMax: number
  monthlyMin: number
  monthlyMax: number
}

export interface Tier {
  number: number
  /** Nome do pacote como o cliente lê ("Site com Agenda e Painel"), em pt-BR. */
  name: string
  items: string[]
  /** Quando oferecer. */
  trigger: string
  /** O que a hospedagem custa para mim por mês. */
  infraCost: string
}

export interface CountryPrices {
  countryCode: string
  countryName: string
  currency: string
  prices: TierPrice[]
}

export interface TierOption extends Tier {
  /** null: o país do cliente não tem preço para este nível. */
  price: TierPrice | null
}

export interface LastProposal {
  tier: number
  setup: number | null
  monthly: number | null
  currency: string
  sentAt: string
}

export interface ProposalOptions {
  locale: string
  countryName: string
  currency: string
  hasPriceTable: boolean
  suggestedTier: number
  suggestionReason: string
  tiers: TierOption[]
  last: LastProposal | null
  /** Por que a proposta não pode sair agora. */
  blockers: string[]
}

/** null = não cobra essa parte (as duas vazias não dá). */
export interface ProposalInput {
  tier: number
  setup: number | null
  monthly: number | null
}

export interface ProposalPreview {
  message: string | null
  blockers: string[]
}

export async function fetchTiers(): Promise<Tier[]> {
  const { data } = await api.get<Tier[]>('/api/tiers')
  return data
}

export async function fetchTierPrices(): Promise<CountryPrices[]> {
  const { data } = await api.get<CountryPrices[]>('/api/tier-prices')
  return data
}

export async function saveTierPrices(
  countryCode: string,
  input: { currency: string; prices: Partial<TierPrice>[] },
): Promise<CountryPrices> {
  const { data } = await api.put<CountryPrices>(`/api/tier-prices/${countryCode}`, input)
  return data
}

export async function fetchProposalOptions(clientId: string): Promise<ProposalOptions> {
  const { data } = await api.get<ProposalOptions>(`/api/clients/${clientId}/proposal`)
  return data
}

export async function previewProposal(clientId: string, input: ProposalInput): Promise<ProposalPreview> {
  const { data } = await api.post<ProposalPreview>(`/api/clients/${clientId}/proposal/preview`, input)
  return data
}

/** Registra a proposta e devolve o link da conversa, no mesmo formato dos outros envios. */
export async function sendProposal(clientId: string, input: ProposalInput): Promise<SentContact> {
  const { data } = await api.post<Omit<SentContact, 'showcase' | 'followUp'>>(
    `/api/clients/${clientId}/proposals`,
    input,
  )
  return { ...data, showcase: null, followUp: null }
}
