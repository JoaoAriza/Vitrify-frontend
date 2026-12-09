import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TemplatesManager } from './TemplatesManager'
import { createTemplate, listTemplates, previewTemplate, type MessageTemplate } from '../api/templates'
import { httpError } from '../test/http'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../api/templates', () => ({
  listTemplates: vi.fn(),
  createTemplate: vi.fn(),
  updateTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  previewTemplate: vi.fn(),
}))

const SEED: MessageTemplate = {
  id: 't1',
  locale: 'pt-BR',
  purpose: 'AMOSTRA',
  name: 'Primeiro contato',
  body: 'Olá! Meu nome é {{meuNome}}…',
  isDefault: true,
  updatedAt: '2026-11-27T10:00:00Z',
}

function renderManager() {
  return renderRoutes([{ path: '/', element: <TemplatesManager /> }], '/')
}

describe('TemplatesManager', () => {
  beforeEach(() => {
    vi.mocked(listTemplates).mockReset().mockResolvedValue([SEED])
    vi.mocked(createTemplate).mockReset()
    vi.mocked(previewTemplate)
      .mockReset()
      .mockImplementation(async (body: string) => ({
        text: body.replace('{{estabelecimento}}', 'Padaria da Vila'),
        unknownVariables: [...body.matchAll(/\{\{(\w+)}}/g)].map((m) => m[1]).filter((v) => v === 'nome'),
        variables: ['estabelecimento', 'cidade', 'meuNome', 'minhaEmpresa', 'link'],
      }))
  })

  it('lista por idioma marcando o padrão', async () => {
    renderManager()

    expect(await screen.findByText('Primeiro contato', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.getByText('padrão')).toBeInTheDocument()
  })

  it('cria a frase de benefícios como finalidade própria (depois da imagem ou do vídeo)', async () => {
    vi.mocked(listTemplates).mockResolvedValue([
      SEED,
      { ...SEED, id: 't2', purpose: 'BENEFICIOS_VIDEO', name: 'Benefícios após o vídeo', isDefault: true },
    ])
    vi.mocked(createTemplate).mockResolvedValue({ ...SEED, id: 't3', purpose: 'BENEFICIOS_AMOSTRA' })
    const user = userEvent.setup()
    renderManager()

    expect(await screen.findByText('· Benefícios após o vídeo do aceite')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '+ Novo template' }))
    const purpose = screen.getByLabelText('Finalidade')
    expect([...(purpose as HTMLSelectElement).options].map((o) => o.text)).toEqual([
      'Primeiro contato com imagem',
      'Primeiro contato só texto',
      'Primeiro contato com vídeo',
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

    await user.click(await screen.findByRole('button', { name: '+ Novo template' }))
    expect(screen.getByRole('button', { name: '{{link}}' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Finalidade'), 'PROPOSTA')
    expect(screen.queryByRole('button', { name: '{{link}}' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '{{valores}}' }))

    expect(screen.getByLabelText('Mensagem')).toHaveValue('{{valores}}')
    await waitFor(() => expect(previewTemplate).toHaveBeenCalledWith('{{valores}}', 'PROPOSTA'))
  })

  it('o botão da variável insere no texto e a prévia usa dados de exemplo', async () => {
    const user = userEvent.setup()
    renderManager()
    await user.click(await screen.findByRole('button', { name: '+ Novo template' }))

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
    await user.click(await screen.findByRole('button', { name: '+ Novo template' }))
    await user.type(screen.getByLabelText('Nome'), 'Teste')
    // Colar em vez de digitar: no user.type, "{" é o começo de uma tecla especial.
    await user.click(screen.getByLabelText('Mensagem'))
    await user.paste('Oi {{nome}}')

    expect(await screen.findByText(/Variável desconhecida: \{\{nome}}$/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Salvar template' }))
    expect(await screen.findByText('Variável desconhecida: {{nome}}.')).toBeInTheDocument()
  })
})
