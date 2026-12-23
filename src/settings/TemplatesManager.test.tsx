import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TemplatesManager } from './TemplatesManager'
import { fetchSettings, type Settings } from '../api/settings'
import {
  createTemplate,
  listTemplates,
  previewTemplate,
  updateTemplate,
  type MessageTemplate,
} from '../api/templates'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/templates', () => ({
  listTemplates: vi.fn(),
  createTemplate: vi.fn(),
  updateTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  previewTemplate: vi.fn(),
}))
vi.mock('../api/settings', () => ({ fetchSettings: vi.fn() }))

function template(overrides: Partial<MessageTemplate>): MessageTemplate {
  return {
    id: 't1',
    locale: 'pt-BR',
    purpose: 'AMOSTRA',
    name: 'Primeiro contato',
    body: 'Olá! Meu nome é {{meuNome}}…',
    isDefault: true,
    updatedAt: '2026-11-27T10:00:00Z',
    ...overrides,
  }
}

const TEMPLATES = [
  template({ id: 'a', body: 'Texto com a imagem' }),
  template({ id: 'a0', name: 'Primeiro contato (anterior)', body: 'Texto antigo', isDefault: false }),
  template({ id: 'v', purpose: 'AMOSTRA_VIDEO', name: 'Primeiro contato com vídeo', body: 'Segue um vídeo curto' }),
  template({ id: 'b', purpose: 'BENEFICIOS_AMOSTRA', name: 'Benefícios após a imagem', body: 'Um site próprio ajuda' }),
  template({ id: 'e', locale: 'en', purpose: 'AMOSTRA_VIDEO', name: 'Primeiro contato com vídeo', body: 'A short video' }),
]

function renderManager() {
  return renderRoutes([{ path: '/', element: <TemplatesManager /> }], '/')
}

function row(label: string): HTMLElement {
  return screen.getByText(label, { selector: 'strong' }).closest('li')!
}

describe('TemplatesManager', () => {
  beforeEach(() => {
    vi.mocked(listTemplates).mockReset().mockResolvedValue(TEMPLATES)
    vi.mocked(fetchSettings)
      .mockReset()
      .mockResolvedValue({ firstContactMode: 'VIDEO' } as Settings)
    vi.mocked(createTemplate).mockReset()
    vi.mocked(updateTemplate).mockReset()
    vi.mocked(previewTemplate)
      .mockReset()
      .mockImplementation(async (body: string) => ({
        text: body.replace('{{estabelecimento}}', 'Padaria da Vila'),
        unknownVariables: [...body.matchAll(/\{\{(\w+)}}/g)].map((m) => m[1]).filter((v) => v === 'nome'),
        variables: ['estabelecimento', 'cidade', 'meuNome', 'minhaEmpresa', 'link'],
      }))
  })

  it('mostra um idioma por vez, separado pelas etapas da conversa', async () => {
    const user = userEvent.setup()
    renderManager()

    expect(await screen.findByRole('tab', { name: 'Português (Brasil)' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getAllByRole('tab')).toHaveLength(8)
    const first = within(screen.getByRole('region', { name: 'Primeiro contato' }))
    expect(first.getByText('Com imagem')).toBeInTheDocument()
    expect(first.getByText('Segue um vídeo curto')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Depois do primeiro contato' })).getByText('Um site próprio ajuda'))
      .toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Depois do aceite' })).toBeInTheDocument()
    expect(screen.queryByText('A short video')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Inglês' }))

    expect(screen.getByRole('tab', { name: 'Inglês' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('A short video')).toBeInTheDocument()
    expect(screen.queryByText('Segue um vídeo curto')).not.toBeInTheDocument()
  })

  it('as setas do teclado andam entre os idiomas', async () => {
    const user = userEvent.setup()
    renderManager()

    await user.click(await screen.findByRole('tab', { name: 'Português (Brasil)' }))
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('tab', { name: 'Português (Portugal)' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Português (Portugal)' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Polonês' })).toHaveAttribute('aria-selected', 'true')
  })

  it('marca “em uso” o primeiro contato do jeito escolhido e recolhe as versões antigas', async () => {
    renderManager()

    await screen.findByRole('tablist')
    await waitFor(() => expect(within(row('Com vídeo')).getByText('em uso')).toBeInTheDocument())
    expect(screen.getAllByText('em uso')).toHaveLength(1)
    // A versão antiga fica dentro de "Outras versões", fechado; o texto padrão fica à mostra.
    expect(within(row('Com imagem')).getByText('Texto com a imagem')).toBeVisible()
    expect(within(row('Com imagem')).getByText('Outras versões (1)')).toBeInTheDocument()
    expect(screen.getByText('Primeiro contato (anterior)')).not.toBeVisible()
    expect(screen.queryByText('Texto antigo')).not.toBeInTheDocument()
  })

  it('sem padrão numa finalidade, avisa e o “Criar” já vem com o idioma e a finalidade', async () => {
    const user = userEvent.setup()
    renderManager()

    await screen.findByRole('tablist')
    expect(within(row('Só texto')).getByText('Nenhuma versão marcada como padrão neste idioma.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Criar Só texto' }))

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Idioma')).toHaveValue('pt-BR')
    expect(screen.getByLabelText('Finalidade')).toHaveValue('CONVITE')
    expect(screen.getByRole('checkbox', { name: /Padrão para Português \(Brasil\)/ })).toBeChecked()
  })

  it('editar troca a lista pelo editor e, ao salvar, volta no idioma do template', async () => {
    vi.mocked(updateTemplate).mockResolvedValue(TEMPLATES[4])
    const user = userEvent.setup()
    renderManager()

    await user.click(await screen.findByRole('tab', { name: 'Inglês' }))
    await user.click(screen.getByRole('button', { name: 'Editar Com vídeo' }))

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Mensagem')).toHaveValue('A short video')
    await user.click(screen.getByRole('button', { name: 'Salvar template' }))

    expect(await screen.findByRole('tab', { name: 'Inglês' })).toHaveAttribute('aria-selected', 'true')
    expect(updateTemplate).toHaveBeenCalledWith('e', expect.objectContaining({ locale: 'en', purpose: 'AMOSTRA_VIDEO' }))
  })

  it('cria a frase de benefícios como finalidade própria (depois da imagem ou do vídeo)', async () => {
    vi.mocked(createTemplate).mockResolvedValue(template({ id: 't3', purpose: 'BENEFICIOS_AMOSTRA' }))
    const user = userEvent.setup()
    renderManager()

    await user.click(await screen.findByRole('button', { name: '+ Novo template em Português (Brasil)' }))
    const purpose = screen.getByLabelText('Finalidade')
    expect([...(purpose as HTMLSelectElement).options].map((o) => o.text)).toEqual([
      'Primeiro contato com imagem',
      'Primeiro contato só texto',
      'Primeiro contato com vídeo',
      'Primeiro contato: site fora do ar',
      'Primeiro contato: ficha sem horário',
      'Envio do vídeo (depois do aceite)',
      'Benefícios após o primeiro contato (imagem ou vídeo)',
      'Benefícios após o vídeo do aceite',
      'Proposta',
    ])
    await user.selectOptions(purpose, 'BENEFICIOS_AMOSTRA')
    await user.type(screen.getByLabelText('Nome'), 'Benefícios curtos')
    await user.click(screen.getByLabelText('Mensagem'))
    await user.paste('Um site próprio ajuda {{estabelecimento}}.')
    await user.click(screen.getByRole('button', { name: 'Salvar template' }))

    await waitFor(() =>
      expect(createTemplate).toHaveBeenCalledWith(expect.objectContaining({ purpose: 'BENEFICIOS_AMOSTRA' })),
    )
  })

  it('a proposta tem as variáveis dela, e a prévia vai com a finalidade', async () => {
    const user = userEvent.setup()
    renderManager()

    await user.click(await screen.findByRole('button', { name: /\+ Novo template/ }))
    expect(screen.getByRole('button', { name: '{{link}}' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Finalidade'), 'PROPOSTA')
    expect(screen.queryByRole('button', { name: '{{link}}' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '{{valores}}' }))

    expect(screen.getByLabelText('Mensagem')).toHaveValue('{{valores}}')
    await waitFor(() => expect(previewTemplate).toHaveBeenCalledWith('{{valores}}', 'PROPOSTA'))
  })

  it('o texto do site fora do ar fica no primeiro contato e tem a variável do endereço antigo', async () => {
    vi.mocked(listTemplates).mockResolvedValue([
      ...TEMPLATES,
      template({ id: 's', purpose: 'SITE_FORA_DO_AR', name: 'Site fora do ar', body: 'O link leva a {{siteAntigo}}' }),
    ])
    const user = userEvent.setup()
    renderManager()

    const first = within(await screen.findByRole('region', { name: 'Primeiro contato' }))
    expect(first.getByText('O link leva a {{siteAntigo}}')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '{{siteAntigo}}' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar Site fora do ar (só texto)' }))

    expect(screen.getByRole('button', { name: '{{siteAntigo}}' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '{{link}}' })).not.toBeInTheDocument()
    expect(screen.getByText(/é o endereço que não abre mais/)).toBeInTheDocument()
    await waitFor(() =>
      expect(previewTemplate).toHaveBeenCalledWith('O link leva a {{siteAntigo}}', 'SITE_FORA_DO_AR'),
    )
  })

  it('o texto da ficha sem horário fica no primeiro contato, com as variáveis comuns', async () => {
    vi.mocked(listTemplates).mockResolvedValue([
      ...TEMPLATES,
      template({ id: 'h', purpose: 'SEM_HORARIO', name: 'Ficha sem horário', body: 'A ficha não mostra o horário' }),
    ])
    const user = userEvent.setup()
    renderManager()

    const first = within(await screen.findByRole('region', { name: 'Primeiro contato' }))
    expect(first.getByText('A ficha não mostra o horário')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar Ficha sem horário (só texto)' }))

    expect(screen.getByRole('button', { name: '{{estabelecimento}}' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '{{siteAntigo}}' })).not.toBeInTheDocument()
    await waitFor(() => expect(previewTemplate).toHaveBeenCalledWith('A ficha não mostra o horário', 'SEM_HORARIO'))
  })

  it('o botão da variável insere no texto e a prévia usa dados de exemplo', async () => {
    const user = userEvent.setup()
    renderManager()
    await user.click(await screen.findByRole('button', { name: /\+ Novo template/ }))

    await user.type(screen.getByLabelText('Mensagem'), 'Oi ')
    await user.click(screen.getByRole('button', { name: '{{estabelecimento}}' }))

    expect(screen.getByLabelText('Mensagem')).toHaveValue('Oi {{estabelecimento}}')
    await waitFor(() => expect(screen.getByText('Oi Padaria da Vila')).toBeInTheDocument())
  })

  it('avisa variável desconhecida e mostra o erro do backend no campo', async () => {
    vi.mocked(createTemplate).mockRejectedValue(
      httpError(400, { detail: 'Verifique os campos destacados.', errors: { body: 'Variável desconhecida: {{nome}}.' } }),
    )
    const user = userEvent.setup()
    renderManager()
    await user.click(await screen.findByRole('button', { name: /\+ Novo template/ }))
    await user.type(screen.getByLabelText('Nome'), 'Teste')
    // Colar em vez de digitar: no user.type, "{" é o começo de uma tecla especial.
    await user.click(screen.getByLabelText('Mensagem'))
    await user.paste('Oi {{nome}}')

    expect(await screen.findByText(/Variável desconhecida: \{\{nome}}$/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Salvar template' }))
    expect(await screen.findByText('Variável desconhecida: {{nome}}.')).toBeInTheDocument()
  })
})
