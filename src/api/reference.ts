import { api } from './client'

export interface Country {
  code: string
  /** Nome em pt-BR. */
  name: string
  /** Está em country_locale (idioma/moeda/fuso conhecidos). */
  mapped: boolean
  defaultLocale: string
  altLocales: string[]
  currency: string | null
  defaultTimeZone: string | null
  singleTimeZone: boolean
}

export interface PhoneInfo {
  valid: boolean
  e164: string | null
  international: string | null
  type: string | null
  whatsappLikely: boolean
  region: string | null
  timeZone: string | null
}

export async function fetchCountries(): Promise<Country[]> {
  const { data } = await api.get<Country[]>('/api/countries')
  return data
}

export async function inspectPhone(number: string, country: string): Promise<PhoneInfo> {
  const { data } = await api.get<PhoneInfo>('/api/phone-numbers/inspect', { params: { number, country } })
  return data
}
