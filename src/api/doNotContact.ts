import { api } from './client'

export interface DoNotContactEntry {
  id: string
  phoneE164: string | null
  phoneInternational: string | null
  placeId: string | null
  reason: string | null
  createdAt: string
}

export async function listDoNotContact(): Promise<DoNotContactEntry[]> {
  const { data } = await api.get<DoNotContactEntry[]>('/api/do-not-contact')
  return data
}

export async function addDoNotContact(input: {
  phone: string
  countryCode: string
  reason?: string
}): Promise<DoNotContactEntry[]> {
  const { data } = await api.post<DoNotContactEntry[]>('/api/do-not-contact', input)
  return data
}

/** Atalho do cadastro: bloqueia o telefone e o place_id do cliente. */
export async function addClientToDoNotContact(clientId: string, reason?: string): Promise<DoNotContactEntry[]> {
  const { data } = await api.post<DoNotContactEntry[]>(`/api/clients/${clientId}/do-not-contact`, { reason })
  return data
}

export async function removeDoNotContact(id: string): Promise<void> {
  await api.delete(`/api/do-not-contact/${id}`)
}
