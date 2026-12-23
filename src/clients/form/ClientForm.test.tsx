import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientForm } from './ClientForm'
import { emptyClientForm } from './formModel'
import { inspectPhone, type Country } from '../../api/reference'
import { fetchAmenityCatalog, type AmenityCatalog, type ClientPayload } from '../../api/clients'
import { httpError } from '../../test/http'
import { renderRoutes } from '../../test/renderRoutes'

vi.mock('../../api/reference', () => ({ inspectPhone: vi.fn() }))
vi.mock('../../api/clients', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/clients')>()),
  fetchAmenityCatalog: vi.fn(),
}))

const FOOD: AmenityCatalog = {
  family: 'FOOD',
  groups: [
    {
      code: 'SERVICE',
      label: 'Opções de serviço',
      items: [
        { code: 'DINE_IN', label: 'Refeição no local' },
        { code: 'TAKEOUT', label: 'Para viagem' },
        { code: 'DELIVERY', label: 'Entrega' },
      ],
    },
    {
      code: 'PAYMENT',
      label: 'Pagamento',
      items: [
        { code: 'CREDIT_CARD', label: 'Cartão de crédito' },
        { code: 'NFC', label: 'Pagamento por aproximação' },
      ],
    },
  ],
}

const RETAIL: AmenityCatalog = {
  family: 'RETAIL',
  groups: [
    { code: 'SERVICE', label: 'Opções de serviço', items: [{ code: 'IN_STORE_PICKUP', label: 'Retirada na loja' }] },
    { code: 'PLACE', label: 'Ambiente', items: [{ code: 'FITTING_ROOM', label: 'Provador' }] },
    { code: 'PAYMENT', label: 'Pagamento', items: [{ code: 'PIX', label: 'Pix' }] },
  ],
}

const COUNTRIES: Country[] = [
  {
    code: 'BR',
    name: 'Brasil',
    mapped: true,
    defaultLocale: 'pt-BR',
    altLocales: [],
    currency: 'BRL',
    defaultTimeZone: 'America/Sao_Paulo',
    singleTimeZone: false,
  },
  {
    code: 'JP',
    name: 'Japão',
    mapped: false,
    defaultLocale: 'en',
    altLocales: [],
    currency: null,
    defaultTimeZone: null,
    singleTimeZone: false,
  },
]

function renderForm(onSubmit: (payload: ClientPayload) => Promise<unknown>, defaultValues = emptyClientForm()) {
  return renderRoutes(
    [
      {
        path: '/',
        element: (
          <ClientForm
            defaultValues={defaultValues}
            countries={COUNTRIES}
            onSubmit={onSubmit}
            submitLabel="Cadastrar cliente"
            photo={<p>foto</p>}
          />
        ),
      },
    ],
    '/',
  )
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome do estabelecimento *'), 'Padaria da Vila')
  await user.type(screen.getByLabelText('Categoria *'), 'Padaria')
  await user.type(screen.getByLabelText('Cidade *'), 'Maringá')
  await user.type(screen.getByLabelText('Telefone *'), '(44) 99999-8888')
}

describe('ClientForm', () => {
  beforeEach(() => {
    vi.mocked(fetchAmenityCatalog)
      .mockReset()
      .mockImplementation(async (category) => (category.toLowerCase().includes('roupa') ? RETAIL : FOOD))
    vi.mocked(inspectPhone).mockReset().mockResolvedValue({
      valid: true,
      e164: '+5544999998888',
      international: '+55 44 99999-8888',
      type: 'MOBILE',
      whatsappLikely: true,
      region: 'BR',
      timeZone: 'America/Sao_Paulo',
    })
  })

  it('não envia sem os obrigatórios e mostra o erro no campo', async () => {
    const onSubmit = vi.fn()
    renderForm(onSubmit)

    expect(screen.queryByLabelText('Site fora do ar')).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    expect(await screen.findByText('Informe o nome do estabelecimento.')).toBeInTheDocument()
    expect(screen.getByText('Informe o telefone.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('envia o payload com os campos automáticos em null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const payload = onSubmit.mock.calls[0][0] as ClientPayload
    expect(payload).toMatchObject({
      businessName: 'Padaria da Vila',
      countryCode: 'BR',
      phone: '(44) 99999-8888',
      whatsappEnabled: null,
      locale: null,
      timeZone: null,
      openingHours: null,
      servesAtCustomer: null,
    })
    expect(payload.theme.primary).toBe('#0f766e')
  })

  it('a caixa "atende no endereço do cliente" vai marcada quando marcada', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('checkbox', { name: /Atende no endereço do cliente/ }))
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).servesAtCustomer).toBe(true)
  })

  it('site fora do ar: só aparece para quem tem, vai junto ao salvar e apagar volta à mensagem normal', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit, { ...emptyClientForm(), deadWebsite: 'http://sartoria.it' })

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).deadWebsite).toBe('http://sartoria.it')

    await user.clear(screen.getByLabelText('Site fora do ar'))
    expect(screen.getByLabelText('Site fora do ar')).toBeInTheDocument() // não some no meio da edição
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect((onSubmit.mock.calls[1][0] as ClientPayload).deadWebsite).toBeNull()
  })

  it('ficha do Google sem horário: vai junto ao salvar e não depende do horário da vitrine', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit, { ...emptyClientForm(), googleHoursMissing: true })

    await fillRequired(user)
    const box = screen.getByRole('checkbox', { name: 'A ficha do Google está sem horário' })
    expect(box).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0] as ClientPayload).toMatchObject({ googleHoursMissing: true, openingHours: null })

    await user.click(box)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect((onSubmit.mock.calls[1][0] as ClientPayload).googleHoursMissing).toBe(false)
  })

  it('"colar lista" do cardápio vira itens com nome e preço', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Colar lista (serviços ou cardápio)' }))
    await user.type(
      screen.getByLabelText('Cole a lista (uma linha por item)'),
      'Brigadeiro - R$ 4,00{Enter}Bolo de cenoura: 9,90{Enter}Café expresso',
    )
    await user.click(screen.getByRole('button', { name: 'Adicionar à lista' }))

    expect(screen.getByRole('status')).toHaveTextContent('3 item(ns) adicionado(s).')
    expect(screen.getByLabelText('Nome *', { selector: '#service-0-name' })).toHaveValue('Brigadeiro')
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).services).toEqual([
      { name: 'Brigadeiro', price: 'R$ 4,00', description: null, includes: [] },
      { name: 'Bolo de cenoura', price: '9,90', description: null, includes: [] },
      { name: 'Café expresso', price: null, description: null, includes: [] },
    ])
  })

  it('composição: digitada item a item, um componente por linha', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: '+ Adicionar serviço ou produto' }))
    await user.type(screen.getByLabelText('Nome *', { selector: '#service-0-name' }), 'X-Burger')
    await user.click(screen.getByRole('button', { name: 'Adicionar o que inclui no serviço 1' }))
    await user.type(screen.getByLabelText('O que inclui (um por linha)'), 'Pão brioche{Enter}{Enter} Cheddar ')
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).services).toEqual([
      { name: 'X-Burger', price: null, description: null, includes: ['Pão brioche', 'Cheddar'] },
    ])
  })

  it('colar por cima: mostra como vai ficar e troca a lista que saiu errada', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    // O caso real: 30 linhas viraram 30 serviços soltos, e a lista cheia não deixava colar outra.
    const wrong = Array.from({ length: 30 }, (_, i) => ({ name: `Linha ${i}`, price: '', description: '', includes: '' }))
    renderForm(onSubmit, { ...emptyClientForm(), services: wrong })

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Colar lista (serviços ou cardápio)' }))
    expect(screen.getByLabelText(/Trocar a lista atual \(30 item\(ns\)\)/)).toBeChecked()
    await user.click(screen.getByLabelText('Cole a lista (uma linha por item)'))
    await user.paste('Nossos serviços\nGold\nPrice: Small Car €120 | SUV €150\nHighlights:\nExterior cleaning\nVacuum cleaning')

    const preview = screen.getByRole('region', { name: 'Como vai ficar' })
    expect(preview).toHaveTextContent('Gold — Small Car €120 | SUV €150 Inclui: Exterior cleaning, Vacuum cleaning')
    expect(preview).toHaveTextContent('Títulos que não viram item: Nossos serviços.')
    await user.click(screen.getByRole('button', { name: 'Trocar a lista' }))

    expect(screen.getByLabelText('O que inclui (um por linha)')).toHaveValue('Exterior cleaning\nVacuum cleaning')
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).services).toEqual([
      {
        name: 'Gold',
        price: 'Small Car €120 | SUV €150',
        description: null,
        includes: ['Exterior cleaning', 'Vacuum cleaning'],
      },
    ])
  })

  it('depoimentos: adiciona, valida, a nota vai como número e o limite é 6', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderForm(onSubmit)

    expect(screen.getByText('Nenhum depoimento: a vitrine fica sem essa parte.')).toBeInTheDocument()
    await fillRequired(user)
    const add = screen.getByRole('button', { name: '+ Adicionar depoimento' })
    await user.click(add)
    await user.type(screen.getByLabelText('Depoimento 1 *'), 'Pão sempre quentinho.')
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    // Sem autor não envia.
    expect(await screen.findByText('Informe quem escreveu.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Quem escreveu *'), 'Maria S.')
    expect(screen.getByLabelText('Nota')).toHaveValue('5') // começa com 5
    await user.selectOptions(screen.getByLabelText('Nota'), '4 estrelas')
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).testimonials).toEqual([
      { text: 'Pão sempre quentinho.', author: 'Maria S.', rating: 4 },
    ])

    for (let i = 1; i < 6; i++) await user.click(add)
    expect(screen.getByLabelText('Depoimento 6 *')).toBeInTheDocument()
    expect(add).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Remover depoimento 6' }))
    expect(screen.queryByLabelText('Depoimento 6 *')).not.toBeInTheDocument()
    expect(add).toBeEnabled()
  })

  it('comodidades marcadas e a nota do Google vão no payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={{ ...emptyClientForm(), amenities: ['DELIVERY'], showGoogleRating: true }}
              countries={COUNTRIES}
              onSubmit={onSubmit}
              submitLabel="Salvar alterações"
              photo={<p>foto</p>}
              google={{ rating: 4.7, count: 443, mapsUri: 'https://maps.google.com/?cid=1' }}
            />
          ),
        },
      ],
      '/',
    )

    expect(screen.getByText(/Nota no Google:/)).toHaveTextContent('Nota no Google: 4,7 ★ (443 avaliações)')
    expect(screen.getByRole('link', { name: 'ver no Google Maps' })).toHaveAttribute('href', 'https://maps.google.com/?cid=1')
    expect(await screen.findByLabelText('Entrega')).toBeChecked()
    await fillRequired(user)
    await user.click(screen.getByLabelText('Para viagem'))
    await user.click(screen.getByLabelText(/Mostrar a nota na vitrine/))
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const payload = onSubmit.mock.calls[0][0] as ClientPayload
    expect(payload.amenities).toEqual(expect.arrayContaining(['DELIVERY', 'TAKEOUT']))
    expect(payload.amenities).toHaveLength(2)
    expect(payload.showGoogleRating).toBe(false)
  })

  it('"Buscar no Google" marca o que veio a mais, não desmarca o que já estava e espera salvar', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const fetchAmenities = vi.fn().mockResolvedValue(['DELIVERY', 'NFC'])
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={{ ...emptyClientForm(), amenities: ['DELIVERY', 'CREDIT_CARD'] }}
              countries={COUNTRIES}
              onSubmit={onSubmit}
              submitLabel="Salvar"
              photo={<p>foto</p>}
              fetchAmenities={fetchAmenities}
            />
          ),
        },
      ],
      '/',
    )
    await fillRequired(user)
    expect(await screen.findByLabelText('Pagamento por aproximação')).not.toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Buscar no Google' }))

    expect(await screen.findByText('1 comodidade marcada. Confira e salve o cadastro.')).toBeInTheDocument()
    expect(screen.getByLabelText('Pagamento por aproximação')).toBeChecked()
    expect(screen.getByLabelText('Cartão de crédito')).toBeChecked()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect((onSubmit.mock.calls[0][0] as ClientPayload).amenities).toEqual(['DELIVERY', 'CREDIT_CARD', 'NFC'])
  })

  it('"Buscar no Google" sem cota ou sem nada informado diz o motivo', async () => {
    const fetchAmenities = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(httpError(409, { detail: 'Limite local de 900 consultas de detalhes atingido.' }))
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={emptyClientForm()}
              countries={COUNTRIES}
              onSubmit={vi.fn()}
              submitLabel="Salvar"
              photo={<p>foto</p>}
              fetchAmenities={fetchAmenities}
            />
          ),
        },
      ],
      '/',
    )

    await user.click(screen.getByRole('button', { name: 'Buscar no Google' }))
    expect(await screen.findByText(/O Google não informa nenhuma comodidade/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Buscar no Google' }))
    expect(await screen.findByText('Limite local de 900 consultas de detalhes atingido.')).toBeInTheDocument()
  })

  it('"Buscar site e redes na web" preenche o campo vazio com o certo e deixa o duvidoso para conferir', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const findOnWeb = vi.fn().mockResolvedValue({
      website: { url: 'https://www.save-h2o.com', sure: true },
      instagram: { url: 'https://www.instagram.com/saveh2o', sure: false },
      facebook: { url: 'https://www.facebook.com/saveh2o', sure: true },
      reused: false,
    })
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={{ ...emptyClientForm(), facebook: 'https://www.facebook.com/outra' }}
              countries={COUNTRIES}
              onSubmit={onSubmit}
              submitLabel="Salvar"
              photo={<p>foto</p>}
              findOnWeb={findOnWeb}
            />
          ),
        },
      ],
      '/',
    )
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Buscar site e redes na web' }))

    expect(await screen.findByRole('link', { name: 'save-h2o.com' })).toHaveAttribute('target', '_blank')
    expect(screen.getByLabelText('Site atual')).toHaveValue('https://www.save-h2o.com')
    expect(screen.getByLabelText('Instagram')).toHaveValue('')
    expect(screen.getByLabelText('Facebook')).toHaveValue('https://www.facebook.com/outra') // não troca sozinho
    expect(screen.getByText('pode ser de outro com o mesmo nome: confira')).toBeInTheDocument()
    expect(screen.getByText('o campo já tem outro endereço')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Usar Instagram instagram.com/saveh2o' }))
    expect(screen.getByLabelText('Instagram')).toHaveValue('https://www.instagram.com/saveh2o')
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      website: 'https://www.save-h2o.com',
      instagram: 'https://www.instagram.com/saveh2o',
      facebook: 'https://www.facebook.com/outra',
    })
  })

  it('"Buscar site e redes na web" não pede para salvar o que já estava no cadastro', async () => {
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={{ ...emptyClientForm(), website: 'https://www.save-h2o.com/' }}
              countries={COUNTRIES}
              onSubmit={vi.fn()}
              submitLabel="Salvar"
              photo={<p>foto</p>}
              findOnWeb={vi.fn().mockResolvedValue({
                website: { url: 'https://www.save-h2o.com', sure: true },
                instagram: { url: 'https://www.instagram.com/saveh2o', sure: true },
                facebook: null,
                reused: true,
              })}
            />
          ),
        },
      ],
      '/',
    )

    await user.click(screen.getByRole('button', { name: 'Buscar site e redes na web' }))

    expect(await screen.findByText('já está no cadastro')).toBeInTheDocument()
    expect(screen.getAllByText('preenchido; salve o cadastro')).toHaveLength(1) // só o Instagram é novo
  })

  it('"Buscar site e redes na web" sem achado ou sem a chave diz o que houve', async () => {
    const findOnWeb = vi
      .fn()
      .mockResolvedValueOnce({ website: null, instagram: null, facebook: null, reused: false })
      .mockRejectedValueOnce(httpError(409, { detail: 'Preencha TAVILY_API_KEY no .env do backend.' }))
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={emptyClientForm()}
              countries={COUNTRIES}
              onSubmit={vi.fn()}
              submitLabel="Salvar"
              photo={<p>foto</p>}
              findOnWeb={findOnWeb}
            />
          ),
        },
      ],
      '/',
    )

    await user.click(screen.getByRole('button', { name: 'Buscar site e redes na web' }))
    expect(await screen.findByText('Não achei site nem rede social dele na web.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Buscar site e redes na web' }))
    expect(await screen.findByText('Preencha TAVILY_API_KEY no .env do backend.')).toBeInTheDocument()
  })

  it('cadastro à mão não tem o botão "Buscar no Google"', async () => {
    renderForm(vi.fn())

    expect(await screen.findByLabelText('Entrega')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Buscar no Google' })).not.toBeInTheDocument()
  })

  it('cliente sem nota do Google: sem o quadro da nota', async () => {
    renderForm(vi.fn())

    expect(await screen.findByLabelText('Pagamento por aproximação')).not.toBeChecked()
    expect(screen.queryByText(/Nota no Google:/)).not.toBeInTheDocument()
  })

  it('as comodidades acompanham a categoria e avisa o que sai ao salvar', async () => {
    const user = userEvent.setup()
    renderRoutes(
      [
        {
          path: '/',
          element: (
            <ClientForm
              defaultValues={{ ...emptyClientForm(), category: 'Padaria', amenities: ['DINE_IN'] }}
              countries={COUNTRIES}
              onSubmit={vi.fn()}
              submitLabel="Salvar alterações"
              photo={<p>foto</p>}
            />
          ),
        },
      ],
      '/',
    )

    expect(await screen.findByLabelText('Refeição no local')).toBeChecked()
    expect(screen.getByText(/Comodidades de/)).toHaveTextContent('Comodidades de comida, pela categoria “Padaria”')

    await user.clear(screen.getByLabelText('Categoria *'))
    await user.type(screen.getByLabelText('Categoria *'), 'Loja de roupas')

    expect(await screen.findByLabelText('Provador')).not.toBeChecked()
    expect(screen.queryByLabelText('Refeição no local')).not.toBeInTheDocument()
    expect(screen.getByText(/Comodidades de/)).toHaveTextContent('Comodidades de loja, pela categoria “Loja de roupas”')
    expect(screen.getByRole('status')).toHaveTextContent('1 comodidade(s) marcada(s) não vale(m) para esta categoria')
  })

  it('mostra no campo o erro que o backend devolveu', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      httpError(400, {
        detail: 'Verifique os campos destacados.',
        errors: { phone: 'Telefone inválido para o país escolhido.', whatsappEnabled: 'campo desconhecido' },
      }),
    )
    const user = userEvent.setup()
    renderForm(onSubmit)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Cadastrar cliente' }))

    expect(await screen.findByText('Telefone inválido para o país escolhido.')).toBeInTheDocument()
    // Erro sem campo correspondente vai para o alerta geral junto com o detail.
    expect(screen.getByText(/Verifique os campos destacados\. campo desconhecido/)).toBeInTheDocument()
  })

  it('telefone fixo: mostra o tipo e o aviso de que fica fora da fila', async () => {
    vi.mocked(inspectPhone).mockResolvedValue({
      valid: true,
      e164: '+554432221234',
      international: '+55 44 3222-1234',
      type: 'FIXED_LINE',
      whatsappLikely: false,
      region: 'BR',
      timeZone: 'America/Sao_Paulo',
    })
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Telefone *'), '44 3222-1234')

    expect(await screen.findByText('Fixo')).toBeInTheDocument()
    expect(screen.getByText(/Provável fixo, sem WhatsApp/)).toBeInTheDocument()
    expect(inspectPhone).toHaveBeenCalledWith('44 3222-1234', 'BR')
  })

  it('avisa quando a cor de destaque não tem contraste', async () => {
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Cor de destaque'), '#797979')

    expect(await screen.findByText(/Texto sobre a cor de destaque \(#797979\)/)).toBeInTheDocument()
  })

  it('paleta sugerida preenche as três cores', async () => {
    const user = userEvent.setup()
    renderForm(vi.fn())

    await user.type(screen.getByLabelText('Categoria *'), 'Barbearia')
    await user.click(screen.getByRole('button', { name: /Navalha/ }))

    expect(screen.getByLabelText('Cor primária *')).toHaveValue('#1f2937')
    expect(screen.getByLabelText('Cor de destaque')).toHaveValue('#d4a017')
  })
})
