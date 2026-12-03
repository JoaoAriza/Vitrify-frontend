import { describe, expect, it } from 'vitest'
import { INCLUDES_MAX, parseServiceList } from './menuList'

const items = (text: string) => parseServiceList(text).items
const item = (name: string, price = '', includes: string[] = []) => ({
  name,
  price,
  description: '',
  includes: includes.join('\n'),
})

describe('parseServiceList: uma linha por item', () => {
  it('o preço no fim vai para o campo Preço', () => {
    expect(
      items(
        'Brigadeiro - R$ 4,00\nBolo de cenoura: 9,90\n\n• Pão de queijo ..... R$ 3\nCoxinha R$ 7,50\nCafé expresso',
      ),
    ).toEqual([
      item('Brigadeiro', 'R$ 4,00'),
      item('Bolo de cenoura', '9,90'),
      item('Pão de queijo', 'R$ 3'),
      item('Coxinha', 'R$ 7,50'),
      item('Café expresso'),
    ])
  })

  it('número solto no fim não é preço', () => {
    expect(items('Combo 2\nPizza 4 queijos\nMarta Rocha')).toEqual([
      item('Combo 2'),
      item('Pizza 4 queijos'),
      item('Marta Rocha'),
    ])
  })

  it('linha só com preço fica como nome (nada some)', () => {
    expect(items('R$ 10,00')).toEqual([item('R$ 10,00')])
  })

  it('moeda depois do número e "a partir de"', () => {
    expect(items('Haarschnitt 35 €\nStrzyżenie - 120 zł\nExterior wash from €35\nCorte a partir de R$ 50')).toEqual([
      item('Haarschnitt', '35 €'),
      item('Strzyżenie', '120 zł'),
      item('Exterior wash', 'from €35'),
      item('Corte', 'a partir de R$ 50'),
    ])
  })

  it('lista toda com o mesmo marcador continua sendo um item por linha', () => {
    expect(items('- Corte\n- Barba\n- Sobrancelha')).toEqual([item('Corte'), item('Barba'), item('Sobrancelha')])
  })
})

describe('parseServiceList: composição', () => {
  it('o caso real do lava-carros: nome, preço por tamanho e duas listas', () => {
    const { items: found, ignored } = parseServiceList(
      [
        'GOLD PREMIUM DETAIL – COMPLETE INTERIOR & EXTERIOR CARE',
        'Price: Small Car €120 | SUV €150',
        '',
        'Highlights:',
        '',
        'Exterior cleaning',
        'Vacuum cleaning',
        '',
        'Services Included:',
        '• Door ledges cleaned',
        '• exterior cleaning',
        '• Windows cleaned',
        '',
        'PLATINUM DETAIL – €200',
        'Includes:',
        'Everything in Gold',
        'Machine polish',
      ].join('\n'),
    )

    expect(found).toEqual([
      item('GOLD PREMIUM DETAIL – COMPLETE INTERIOR & EXTERIOR CARE', 'Small Car €120 | SUV €150', [
        'Exterior cleaning',
        'Vacuum cleaning',
        'Door ledges cleaned',
        'Windows cleaned',
      ]),
      item('PLATINUM DETAIL', '€200', ['Everything in Gold', 'Machine polish']),
    ])
    expect(ignored).toEqual([])
  })

  it('marcadores embaixo do nome: "Gold:" vira item, "Bebidas:" é só título', () => {
    const list = parseServiceList(
      'Gold:\n- Lavagem externa\n- Aspiração\nPlatinum R$ 180\n- Polimento\n\nBebidas:\nCoca-Cola R$ 6\nSuco R$ 8',
    )

    expect(list.items).toEqual([
      item('Gold', '', ['Lavagem externa', 'Aspiração']),
      item('Platinum', 'R$ 180', ['Polimento']),
      item('Coca-Cola', 'R$ 6'),
      item('Suco', 'R$ 8'),
    ])
    expect(list.ignored).toEqual(['Bebidas'])
  })

  it('mensagem do WhatsApp: negrito, emojis diferentes e lista dentro de lista', () => {
    expect(items('🚗 *Gold* - R$ 80\n✅ Lavagem externa\n✅ Aspiração\n🚙 *Platinum* - R$ 120\n✅ Tudo do Gold')).toEqual([
      item('Gold', 'R$ 80', ['Lavagem externa', 'Aspiração']),
      item('Platinum', 'R$ 120', ['Tudo do Gold']),
    ])
    expect(items('- Gold R$ 80\n  - Lavagem externa\n  - Aspiração\n- Platinum R$ 120')).toEqual([
      item('Gold', 'R$ 80', ['Lavagem externa', 'Aspiração']),
      item('Platinum', 'R$ 120'),
    ])
  })

  it('cardápio: ingredientes na linha de baixo, entre parênteses ou depois de "Ingredientes:"', () => {
    expect(
      items(
        [
          'X-Salada R$ 25,00',
          'Pão, hambúrguer, queijo, alface e tomate',
          'X-Bacon (pão, hambúrguer, bacon) - R$ 28,00',
          'X-Tudo R$ 35',
          'Ingredientes: pão, ovo e presunto',
          'Batata frita R$ 14',
        ].join('\n'),
      ),
    ).toEqual([
      item('X-Salada', 'R$ 25,00', ['Pão', 'hambúrguer', 'queijo', 'alface', 'tomate']),
      item('X-Bacon', 'R$ 28,00', ['pão', 'hambúrguer', 'bacon']),
      item('X-Tudo', 'R$ 35', ['pão', 'ovo', 'presunto']),
      item('Batata frita', 'R$ 14'),
    ])
  })

  it('vários tamanhos na mesma linha, ou na linha de baixo', () => {
    expect(items('Pizza Margherita: P R$ 30 | M R$ 40 | G R$ 50\nGold\nSmall Car €120 | SUV €150')).toEqual([
      item('Pizza Margherita', 'P R$ 30 | M R$ 40 | G R$ 50'),
      item('Gold', 'Small Car €120 | SUV €150'),
    ])
  })

  it('o título da lista não vira item, com ou sem dois-pontos', () => {
    const list = parseServiceList('Nossos serviços\n- Corte\n- Barba\n\nCARDÁPIO:\nCafé R$ 5')

    expect(list.items).toEqual([item('Corte'), item('Barba'), item('Café', 'R$ 5')])
    expect(list.ignored).toEqual(['Nossos serviços', 'CARDÁPIO'])
  })

  it('respeita os limites do cadastro', () => {
    const [long] = items(`Gold R$ 80\n${Array.from({ length: 40 }, (_, i) => `- item ${i} ${'x'.repeat(130)}`).join('\n')}`)
    const lines = long.includes.split('\n')

    expect(lines).toHaveLength(INCLUDES_MAX)
    expect(Math.max(...lines.map((l) => l.length))).toBe(120)
  })
})
