import type { Client } from '../api/clients'
import { STATUS_LABELS } from './constants'

/** Linha abaixo do nome do cliente: "Vitrine gerada · Cadastro manual". */
export function clientMeta(client: Client): string {
  return `${STATUS_LABELS[client.status]} · ${client.source === 'MAPS' ? 'Importado do Maps' : 'Cadastro manual'}`
}
