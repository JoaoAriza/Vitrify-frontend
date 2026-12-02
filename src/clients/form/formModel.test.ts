import { describe, expect, it } from 'vitest'
import type { Client } from '../../api/clients'
import { clientFormSchema, clientToForm, emptyClientForm, formToPayload, serverErrorPath } from './formModel'

const CLIENT: Client = {
  id: 'c1',
  source: 'MANUAL',
  placeId: null,
  businessName: 'Padaria da Vila',
  category: 'Padaria',
  countryCode: 'BR',
  region: 'PR',
  city: 'Maringá',
  address: null,
  phoneE164: '+554432221234',
  phoneInternational: '+55 44 3222-1234',
  phoneType: 'FIXED_LINE',
  whatsappEnabled: true,
  whatsappAuto: false,
  email: null,
  website: 'https://padaria.com.br',
  instagram: null,
  facebook: null,
  tagline: null,
  about: null,
  services: [{ name: 'Pão francês', description: null, price: 'R$ 0,90' }],
  openingHours: { MON: [{ open: '06:00', close: '12:00' }], SUN: [] },
  locale: 'pt-BR',
  localeAuto: true,
  timeZone: 'America/Manaus',
  timeZoneAuto: false,
  theme: { primary: '#0f766e', secondary: null, accent: '#f59e0b', mode: 'light', fontPair: 'moderna' },
  themeContrast: { onPrimary: '#ffffff', primaryRatio: 5.4, onSecondary: null, onAccent: '#111111', warnings: [] },
  preferredTemplate: 'moderno',
  hasPhoto: false,
  doNotContact: false,
  notes: null,
  status: 'NOVO',
  createdAt: '2026-11-27T10:00:00Z',
  updatedAt: '2026-11-27T10:00:00Z',
  amenities: ['DELIVERY', 'TAKEOUT'],
  googleRating: 4.7,
  googleRatingCount: 443,
  googleMapsUri: 'https://maps.google.com/?cid=1',
  showGoogleRating: true,
  heroMediaEnabled: true,
  galleryPhotosEnabled: false,
  galleryVideosEnabled: true,
  media: [],
}

describe('formModel', () => {
  it('cadastro novo: campos automáticos vão como null', () => {
    const values = {
      ...emptyClientForm(),
      businessName: ' Padaria ',
      category: 'Padaria',
      city: 'Maringá',
      phone: '(44) 99999-8888',
    }
    const payload = formToPayload(values)

    expect(payload.businessName).toBe('Padaria')
    expect(payload.whatsappEnabled).toBeNull()
    expect(payload.locale).toBeNull()
    expect(payload.timeZone).toBeNull()
    expect(payload.openingHours).toBeNull()
    expect(payload.theme.secondary).toBeNull()
    expect(payload.preferredTemplate).toBeNull()
    expect(clientFormSchema.safeParse(values).success).toBe(true)
  })

  it('ida e volta: o que veio da API volta igual, com os overrides preservados', () => {
    const values = clientToForm(CLIENT)

    expect(values.whatsappMode).toBe('on') // fixo, mas forçado
    expect(values.locale).toBe('') // automático
    expect(values.timeZone).toBe('America/Manaus') // forçado
    expect(values.hours.find((h) => h.day === 'MON')?.closed).toBe(false)
    expect(values.hours.find((h) => h.day === 'SUN')?.closed).toBe(true) // lista vazia
    expect(values.hours.find((h) => h.day === 'TUE')?.closed).toBe(true) // dia ausente = fechado

    const payload = formToPayload(values)
    expect(payload.whatsappEnabled).toBe(true)
    expect(payload.timeZone).toBe('America/Manaus')
    expect(payload.openingHours?.MON).toEqual([{ open: '06:00', close: '12:00' }])
    expect(payload.openingHours?.SUN).toEqual([])
    expect(payload.services).toEqual([{ name: 'Pão francês', description: null, price: 'R$ 0,90' }])
    // As caixas de mídia vão e voltam como estão.
    expect(payload).toMatchObject({ heroMediaEnabled: true, galleryPhotosEnabled: false, galleryVideosEnabled: true })
  })

  it('cadastro novo: mídia da vitrine começa desligada', () => {
    expect(formToPayload(emptyClientForm())).toMatchObject({
      heroMediaEnabled: false,
      galleryPhotosEnabled: false,
      galleryVideosEnabled: false,
    })
  })

  it('valida cor e e-mail', () => {
    const values = {
      ...clientToForm(CLIENT),
      email: 'nao-eh-email',
      theme: { ...clientToForm(CLIENT).theme, primary: 'red' },
    }
    const result = clientFormSchema.safeParse(values)

    expect(result.success).toBe(false)
    const paths = result.error?.issues.map((i) => i.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['email', 'theme.primary']))
  })

  it.each([
    ['phone', 'phone'],
    ['theme.primary', 'theme.primary'],
    ['services[2].name', 'services.2.name'],
    ['openingHours[SUN][0].close', 'hours.6.ranges.0.close'],
    ['whatsappEnabled', null],
    ['algoQueNaoExiste', null],
  ])('erro do backend %s → campo %s', (key, expected) => {
    expect(serverErrorPath(key, emptyClientForm())).toBe(expected)
  })
})
