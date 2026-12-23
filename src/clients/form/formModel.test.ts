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
  testimonials: [{ text: 'Melhor pão da cidade.\nSempre quentinho.', author: 'Maria S.', rating: 5 }],
  legalInfo: null,
  servesAtCustomer: false,
  deadWebsite: null,
  googleHoursMissing: false,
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
    // Cadastro antigo, sem o campo: a composição volta vazia.
    expect(payload.services).toEqual([{ name: 'Pão francês', description: null, price: 'R$ 0,90', includes: [] }])
    // As caixas de mídia vão e voltam como estão.
    expect(payload).toMatchObject({ heroMediaEnabled: true, galleryPhotosEnabled: false, galleryVideosEnabled: true })
    // Depoimentos: a quebra de linha do texto fica.
    expect(payload.testimonials).toEqual([
      { text: 'Melhor pão da cidade.\nSempre quentinho.', author: 'Maria S.', rating: 5 },
    ])
  })

  it('depoimentos: tira espaços das pontas e cadastro novo começa sem nenhum', () => {
    expect(formToPayload(emptyClientForm()).testimonials).toEqual([])

    const values = {
      ...clientToForm(CLIENT),
      testimonials: [{ text: '  Atendimento nota 10.  ', author: ' João P. ', rating: 4 }],
    }
    expect(formToPayload(values).testimonials).toEqual([{ text: 'Atendimento nota 10.', author: 'João P.', rating: 4 }])
  })

  it('depoimentos: valida texto, autor, nota e o limite de 6', () => {
    const base = clientToForm(CLIENT)
    const invalid = clientFormSchema.safeParse({
      ...base,
      testimonials: [
        { text: '   ', author: 'Ana', rating: 5 },
        { text: 'Ótimo.', author: '', rating: 5 },
        { text: 'Ótimo.', author: 'Ana', rating: 0 },
        { text: 'x'.repeat(401), author: 'Ana', rating: 6 },
      ],
    })
    expect(invalid.success).toBe(false)
    const paths = invalid.error?.issues.map((i) => i.path.join('.'))
    expect(paths).toEqual(
      expect.arrayContaining([
        'testimonials.0.text',
        'testimonials.1.author',
        'testimonials.2.rating',
        'testimonials.3.text',
        'testimonials.3.rating',
      ]),
    )

    const seven = Array.from({ length: 7 }, () => ({ text: 'Ótimo.', author: 'Ana', rating: 5 }))
    const tooMany = clientFormSchema.safeParse({ ...base, testimonials: seven })
    expect(tooMany.error?.issues.map((i) => i.message)).toContain('No máximo 6 depoimentos.')
    expect(clientFormSchema.safeParse({ ...base, testimonials: seven.slice(0, 6) }).success).toBe(true)
  })

  it('composição: lista ↔ uma linha por componente, com os limites do backend', () => {
    const values = clientToForm({ ...CLIENT, services: [{ name: 'Gold', includes: ['Lavagem', 'Aspiração'] }] })
    expect(values.services[0].includes).toBe('Lavagem\nAspiração')

    const edited = { ...values, services: [{ ...values.services[0], includes: ' Lavagem \n\n  \nCera' }] }
    expect(formToPayload(edited).services[0].includes).toEqual(['Lavagem', 'Cera'])

    const messages = (includes: string) =>
      clientFormSchema
        .safeParse({ ...values, services: [{ ...values.services[0], includes }] })
        .error?.issues.map((i) => i.message)
    expect(messages(Array(31).fill('item').join('\n'))).toEqual(['No máximo 30 linhas.'])
    expect(messages('x'.repeat(121))).toEqual(['No máximo 120 caracteres por linha.'])
    expect(messages(Array(30).fill('item').join('\n\n'))).toBeUndefined()
  })

  it('dados legais: opcionais, sem espaços nas pontas', () => {
    expect(formToPayload(emptyClientForm()).legalInfo).toBeNull()
    expect(clientToForm({ ...CLIENT, legalInfo: 'Padaria Lda · NIF 501234567' }).legalInfo).toBe(
      'Padaria Lda · NIF 501234567',
    )
    expect(formToPayload({ ...clientToForm(CLIENT), legalInfo: '  NIF 501234567 ' }).legalInfo).toBe('NIF 501234567')
  })

  it('ficha do Google sem horário: vai e volta, sem mexer no horário da vitrine', () => {
    expect(formToPayload(emptyClientForm()).googleHoursMissing).toBe(false)
    const form = clientToForm({ ...CLIENT, googleHoursMissing: true })
    expect(form.googleHoursMissing).toBe(true)
    expect(formToPayload(form)).toMatchObject({
      googleHoursMissing: true,
      openingHours: formToPayload(clientToForm(CLIENT)).openingHours,
    })
  })

  it('atende no cliente: cadastro novo sem mexer vai null (decide o ramo); depois, o que está no cadastro', () => {
    expect(formToPayload(emptyClientForm()).servesAtCustomer).toBeNull()
    expect(formToPayload(emptyClientForm()).deadWebsite).toBeNull()
    expect(clientToForm({ ...CLIENT, servesAtCustomer: true }).servesAtCustomer).toBe(true)
    expect(formToPayload({ ...clientToForm(CLIENT), servesAtCustomer: true }).servesAtCustomer).toBe(true)
    expect(formToPayload(clientToForm(CLIENT)).servesAtCustomer).toBe(false)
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
    ['services[2].includes[4]', 'services.2.includes'],
    ['legalInfo', 'legalInfo'],
    ['testimonials[1].text', 'testimonials.1.text'],
    ['openingHours[SUN][0].close', 'hours.6.ranges.0.close'],
    ['whatsappEnabled', null],
    ['algoQueNaoExiste', null],
  ])('erro do backend %s → campo %s', (key, expected) => {
    expect(serverErrorPath(key, emptyClientForm())).toBe(expected)
  })
})
