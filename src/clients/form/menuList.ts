/** Um item da lista colada (o mesmo formato dos serviços do formulário). */
export interface PastedItem {
  name: string
  price: string
  description: string
}

/**
 * Preço no fim da linha, separado por "-", "–", ":", "|", "..." ou espaço:
 * com moeda ("R$ 4", "€ 3,50") ou com centavos ("7,50"). Um número solto no fim não é
 * preço ("Combo 2", "Pizza 4 queijos" ficam como nome).
 */
const PRICE_AT_END =
  /^(.*?)(?:\s*[-–—:|·]\s*|\s*\.{2,}\s*|\s+)((?:R\$|US\$|\$|€|£)\s?\d[\d.]*(?:,\d{1,2})?|\d+[.,]\d{2})\s*$/i

/**
 * "Colar lista" do cardápio: uma linha = um item; o preço no fim da linha vai para o campo
 * Preço. Linhas vazias e marcadores de lista ("- ", "• ", "* ") são ignorados.
 */
export function parseMenuList(text: string): PastedItem[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*·]\s+/, '').trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const match = PRICE_AT_END.exec(line)
      // O nome precisa ter letra: em "R$ 10,00" o "R$" não é nome — a linha inteira fica como nome.
      const named = match !== null && /\p{L}{2,}/u.test(match[1])
      const name = (named ? match[1] : line).trim()
      const price = named ? match[2].trim() : ''
      return { name: name.slice(0, 120), price: price.slice(0, 40), description: '' }
    })
}
