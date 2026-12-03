/** Um item da lista colada (o mesmo formato dos serviços do formulário). */
export interface PastedItem {
  name: string
  price: string
  description: string
  /** A composição, uma linha por componente. */
  includes: string
}

export interface PastedList {
  items: PastedItem[]
  /** Títulos de seção ("Bebidas:", "Nossos serviços") que não viraram item. */
  ignored: string[]
}

export const SERVICE_NAME_MAX = 120
export const SERVICE_PRICE_MAX = 80
export const INCLUDES_MAX = 30
export const INCLUDES_LINE_MAX = 120

/** "R$ 4", "€ 3,50", "CHF 35" · "35 €", "120 zł" · "7,50" (número solto não é preço: "Combo 2"). */
const MONEY =
  '(?:(?:R\\$|US\\$|\\$|€|£|CHF\\s|EUR\\s|PLN\\s)\\s?\\d[\\d.]*(?:,\\d{1,2})?' +
  '|\\d[\\d.]*(?:,\\d{1,2})?\\s?(?:€|£|zł|EUR\\b|PLN\\b|CHF\\b)' +
  '|\\d+[.,]\\d{2})'
const FROM = '(?:(?:a partir de|à partir de|from|desde|ab|od)\\s+)?'

/** Preço no fim da linha, separado por "-", "–", ":", "|", "..." ou espaço. */
const PRICE_AT_END = new RegExp(`^(.*?)(?:\\s*[-–—:|·]\\s*|\\s*\\.{2,}\\s*|\\s+)(${FROM}${MONEY})\\s*$`, 'i')
const ENDS_WITH_MONEY = new RegExp(`${MONEY}\\s*$`, 'i')

/** "Price: Small Car €120 | SUV €150": o preço do item de cima, do jeito que está escrito. */
const PRICE_LINE = /^(?:pre[çc]os?|valor(?:es)?|prices?|precios?|prix|preise?|prezz[oi]|cen[ay])\s*[:–—-]\s*(.+)$/i

/** Marcador de lista: "- ", "* ", "•", "✓" ou um emoji ("✅ Lavagem externa"). */
const BULLET = /^(?:([-*+–])\s+|([•·▪◦‣✓✔☑➤►→])️?\s*|(\p{Extended_Pictographic})️?\s*)/u

/** Títulos que anunciam a composição, sem acento: "Inclui:", "Services Included:", "Ingredientes:". */
const COMPOSITION =
  /(inclu|inklusiv|enthalt|comprend|compris|ingredien|zutaten|skladnik|sklad:|zawiera|obejmuje|composi|highlights|destaques|vem com|acompanha|comes with|what you get)/

/** A linha inteira é só o título da lista, com ou sem ":". */
const LIST_TITLE =
  /^(?:(?:nossos|our|nuestros|nos|i nostri|unsere|nasze)\s+)?(?:servicos|services|servicios|servizi|leistungen|uslugi|produtos|products|productos|produits|prodotti|produkte|produkty|cardapio|menu|carta|speisekarte|precos|prices|price list|tabela de precos|precios|preise|cennik|prezzi)\s*:?$/

interface Line {
  text: string
  indent: number
  /** O marcador usado ("-", "•", "✅"), ou null. */
  bullet: string | null
}

interface Draft {
  name: string
  price: string
  includes: string[]
  indent: number
  bullet: string | null
  /** Índice da última linha que mexeu neste item. */
  lastLine: number
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/gi, 'l')
    .toLowerCase()

function readLine(raw: string): Line {
  const indent = raw.length - raw.trimStart().length
  const trimmed = raw.trim().replace(/^#+\s+/, '')
  const match = BULLET.exec(trimmed)
  const text = (match ? trimmed.slice(match[0].length) : trimmed)
    .replace(/\*+([^*]+)\*+/g, '$1') // negrito do WhatsApp e do markdown
    .trim()
  return { text, indent, bullet: match ? (match[1] ?? match[2] ?? match[3]) : null }
}

/** "pão, carne, queijo e alface" → 4 partes; menos de 3 partes não é lista de ingredientes. */
function ingredients(text: string, min = 3): string[] | null {
  const parts = text
    .replace(/\.$/, '')
    .split(/\s*[,;]\s*/)
    .filter((p) => p !== '')
  const last = parts.pop()
  if (last === undefined) return null
  const all = [...parts, ...last.replace(/^(?:e|and|y|et|und|i)\s+/i, '').split(/\s+(?:e|and|y|et|und|i)\s+/i)]
  return parts.length > 0 && all.length >= min && all.every((p) => p.length <= 60) ? all : null
}

/** "X-Burger (pão, carne, queijo)" ou "X-Burger: pão, carne, queijo" → nome + composição. */
function splitName(name: string): { name: string; includes: string[] } {
  const match = /^(.+?)\s*(?:\(([^()]+)\)|:\s*(.+))$/.exec(name)
  const includes = match && /\p{L}{2,}/u.test(match[1]) ? ingredients(match[2] ?? match[3]) : null
  return match && includes ? { name: match[1].trim(), includes } : { name, includes: [] }
}

/** "Pizza: P R$ 30 | G R$ 50" → nome + preços; sem nome antes dos preços, name = ''. */
function variations(text: string): { name: string; price: string } | null {
  const parts = text.split('|').map((p) => p.trim())
  if (parts.length < 2 || !parts.every((p) => ENDS_WITH_MONEY.test(p))) return null
  const first = /^(.*\p{L}{2,}.*?)(?::\s*|\s+[-–—]\s+)(.+)$/u.exec(parts[0])
  if (!first) return { name: '', price: parts.join(' | ') }
  return { name: first[1].trim(), price: [first[2].trim(), ...parts.slice(1)].join(' | ') }
}

/**
 * "Colar lista": lê o cardápio ou a tabela que o cliente mandou.
 *
 * - uma linha = um item; o preço no fim da linha vai para o campo Preço;
 * - linha com marcador ("- ", "•", "✅") embaixo de um item sem marcador é a composição dele;
 * - o mesmo para o que vem depois de "Inclui:", "Highlights:", "Ingredientes:"…;
 * - "pão, carne, queijo" logo abaixo de um item com preço também;
 * - "Preço: …" é o preço do item de cima, inteiro ("Carro pequeno €120 | SUV €150").
 *
 * Só organiza: o resultado aparece numa prévia e vira campos editáveis.
 */
export function parseServiceList(text: string): PastedList {
  const lines = text.split(/\r?\n/).map(readLine)
  const drafts: Draft[] = []
  const ignored: string[] = []
  let current: Draft | null = null
  /** Depois de "Inclui:": toda linha sem preço é componente, até uma linha vazia. */
  let composing = false
  let composed = 0

  const start = (line: Line, index: number, name: string, price: string) => {
    const split = splitName(name)
    current = { ...split, price, indent: line.indent, bullet: line.bullet, lastLine: index }
    drafts.push(current)
    composing = false
  }

  lines.forEach((line, index) => {
    if (line.text === '') {
      if (composing && composed > 0) composing = false
      return
    }
    const key = plain(line.text)
    const item = current as Draft | null

    const priceLine = PRICE_LINE.exec(line.text)
    if (priceLine && item) {
      item.price = item.price === '' ? priceLine[1].trim() : `${item.price} | ${priceLine[1].trim()}`
      item.lastLine = index
      return
    }

    if (LIST_TITLE.test(key)) {
      ignored.push(line.text.replace(/:$/, ''))
      current = null
      composing = false
      return
    }

    // "Inclui:" abre a composição; "Inclui: a, b e c" já traz ela na linha.
    const colon = line.text.indexOf(':')
    if (item && colon > 0 && COMPOSITION.test(plain(line.text.slice(0, colon + 1)))) {
      const rest = line.text.slice(colon + 1).trim()
      item.includes.push(...(rest === '' ? [] : (ingredients(rest, 2) ?? [rest])))
      item.lastLine = index
      composing = rest === ''
      composed = 0
      return
    }

    if (line.text.endsWith(':')) {
      const title = line.text.slice(0, -1).trim()
      const next = lines.slice(index + 1).find((l) => l.text !== '')
      // "Gold:" com marcadores embaixo é um item; "Bebidas:" com itens embaixo é só um título.
      if (next && next.bullet !== null && !ENDS_WITH_MONEY.test(next.text)) {
        start({ ...line, bullet: null }, index, title, '')
      } else {
        ignored.push(title)
        current = null
        composing = false
      }
      return
    }

    const several = variations(line.text)
    if (several && several.name !== '') {
      start(line, index, several.name, several.price)
      return
    }
    if (several && item && item.price === '' && item.lastLine === index - 1) {
      item.price = several.price
      item.lastLine = index
      return
    }

    const priced = several ? null : PRICE_AT_END.exec(line.text)
    // O nome precisa ter letra: em "R$ 10,00" o "R$" não é nome — a linha inteira fica como nome.
    if (priced && /\p{L}{2,}/u.test(priced[1])) {
      start(line, index, priced[1].trim(), priced[2].trim())
      return
    }

    const below =
      item !== null &&
      line.bullet !== null &&
      (item.bullet === null || line.indent > item.indent || line.bullet !== item.bullet)
    if (item && (composing || below)) {
      item.includes.push(line.text)
      item.lastLine = index
      composed += 1
      return
    }

    const inline = line.bullet === null ? ingredients(line.text) : null
    if (inline && item && item.price !== '' && item.includes.length === 0 && item.lastLine === index - 1) {
      item.includes.push(...inline)
      item.lastLine = index
      return
    }

    start(line, index, line.text, '')
  })

  return { items: drafts.map(toItem), ignored }
}

function toItem(draft: Draft): PastedItem {
  const seen = new Set<string>()
  const includes = draft.includes
    .map((part) => part.trim().slice(0, INCLUDES_LINE_MAX))
    .filter((part) => part !== '' && !seen.has(plain(part)) && seen.add(plain(part)))
    .slice(0, INCLUDES_MAX)
  return {
    name: draft.name.slice(0, SERVICE_NAME_MAX),
    price: draft.price.slice(0, SERVICE_PRICE_MAX),
    description: '',
    includes: includes.join('\n'),
  }
}
