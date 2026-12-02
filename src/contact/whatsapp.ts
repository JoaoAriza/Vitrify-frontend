/**
 * Copia o PNG da amostra para a área de transferência (HANDOFF §4.9: depois de enviar o
 * texto, Ctrl+V cola a imagem na conversa). localhost conta como contexto seguro.
 * Precisa rodar antes de abrir a aba do WhatsApp: com a aba nova em foco, o navegador
 * recusa a escrita ("Document is not focused").
 */
export async function copyImageToClipboard(pngUrl: string): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Este navegador não copia imagens.')
  }
  const blob = fetch(pngUrl, { credentials: 'same-origin' }).then((response) => {
    if (!response.ok) throw new Error(`PNG indisponível (HTTP ${response.status}).`)
    return response.blob()
  })
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}

/**
 * Copia a frase de benefícios (texto puro). Vem de um clique nesta aba, depois de voltar do
 * WhatsApp: a imagem já foi colada lá, então a área de transferência pode ser reaproveitada.
 */
export async function copyTextToClipboard(text: string): Promise<void> {
  if (!navigator.clipboard) {
    throw new Error('Este navegador não copia texto.')
  }
  await navigator.clipboard.writeText(text)
}

/**
 * Abre uma aba vazia ainda dentro do clique (senão o bloqueador de pop-up barra) e só depois
 * aponta para o WhatsApp Web — o link só existe quando o backend registra o envio.
 */
export function openBlankTab(): Window | null {
  return window.open('', '_blank')
}

export function sendTabTo(tab: Window | null, url: string): boolean {
  if (!tab || tab.closed) return false
  tab.opener = null // a página do WhatsApp não ganha acesso a esta
  tab.location.href = url
  return true
}
