import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PhotoField } from './PhotoField'

function file(name: string, type: string, size: number) {
  return new File([new Uint8Array(size)], name, { type })
}

describe('PhotoField', () => {
  // applyAccept: false — simula o usuário burlando o filtro do seletor de arquivos.
  const user = userEvent.setup({ applyAccept: false })

  it('aceita JPEG, PNG ou WebP até 5 MB', async () => {
    const onSelect = vi.fn()
    render(<PhotoField previewUrl={null} onSelect={onSelect} onRemove={vi.fn()} />)

    const photo = file('foto.webp', 'image/webp', 1024)
    await user.upload(screen.getByLabelText('Arquivo da foto'), photo)

    expect(onSelect).toHaveBeenCalledWith(photo)
  })

  it('recusa outro formato sem chamar o upload', async () => {
    const onSelect = vi.fn()
    render(<PhotoField previewUrl={null} onSelect={onSelect} onRemove={vi.fn()} />)

    await user.upload(screen.getByLabelText('Arquivo da foto'), file('anim.gif', 'image/gif', 1024))

    expect(screen.getByRole('alert')).toHaveTextContent('Envie JPEG, PNG ou WebP')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('recusa mais de 5 MB sem chamar o upload', async () => {
    const onSelect = vi.fn()
    render(<PhotoField previewUrl={null} onSelect={onSelect} onRemove={vi.fn()} />)

    await user.upload(screen.getByLabelText('Arquivo da foto'), file('grande.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1))

    expect(screen.getByRole('alert')).toHaveTextContent('no máximo 5 MB')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('com foto: mostra a prévia e permite remover', async () => {
    const onRemove = vi.fn()
    render(<PhotoField previewUrl="/api/clients/1/photo?v=1" onSelect={vi.fn()} onRemove={onRemove} />)

    expect(screen.getByRole('img', { name: 'Foto do estabelecimento' })).toHaveAttribute(
      'src',
      '/api/clients/1/photo?v=1',
    )
    await user.click(screen.getByRole('button', { name: 'Remover foto' }))
    expect(onRemove).toHaveBeenCalled()
  })
})
