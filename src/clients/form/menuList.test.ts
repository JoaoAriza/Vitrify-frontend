import { describe, expect, it } from 'vitest'
import { parseMenuList } from './menuList'

describe('parseMenuList ("colar lista" do cardápio)', () => {
  it('uma linha por item, com o preço no fim indo para o campo Preço', () => {
    expect(
      parseMenuList(
        'Brigadeiro - R$ 4,00\nBolo de cenoura: 9,90\n\n• Pão de queijo ..... R$ 3\nCoxinha R$ 7,50\nCafé expresso',
      ),
    ).toEqual([
      { name: 'Brigadeiro', price: 'R$ 4,00', description: '' },
      { name: 'Bolo de cenoura', price: '9,90', description: '' },
      { name: 'Pão de queijo', price: 'R$ 3', description: '' },
      { name: 'Coxinha', price: 'R$ 7,50', description: '' },
      { name: 'Café expresso', price: '', description: '' },
    ])
  })

  it('número solto no fim não é preço', () => {
    expect(parseMenuList('Combo 2\nPizza 4 queijos\nMarta Rocha')).toEqual([
      { name: 'Combo 2', price: '', description: '' },
      { name: 'Pizza 4 queijos', price: '', description: '' },
      { name: 'Marta Rocha', price: '', description: '' },
    ])
  })

  it('linha só com preço fica como nome (nada some)', () => {
    expect(parseMenuList('R$ 10,00')).toEqual([{ name: 'R$ 10,00', price: '', description: '' }])
  })
})
