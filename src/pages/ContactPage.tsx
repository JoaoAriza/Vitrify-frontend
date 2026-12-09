import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getClient } from '../api/clients'
import { fetchContacts } from '../api/contacts'
import { addClientToDoNotContact } from '../api/doNotContact'
import { toProblem } from '../api/problem'
import { ClientHeader } from '../clients/ClientHeader'
import { clientMeta } from '../clients/format'
import { ContactHistory } from '../contact/ContactHistory'
import { ConversationPanel } from '../contact/ConversationPanel'
import { FirstContactPanel } from '../contact/FirstContactPanel'
import { SentNotice, type SentState } from '../contact/SentNotice'
import { VideoPanel } from '../contact/VideoPanel'
import { ProposalPanel } from '../proposal/ProposalPanel'
import forms from '../styles/forms.module.css'
import styles from '../contact/Contact.module.css'

/** Aba "Contato" do cliente (HANDOFF §4.5). */
export function ContactPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const [sent, setSent] = useState<SentState | null>(null)

  const client = useQuery({ queryKey: ['client', id], queryFn: () => getClient(id) })
  const contacts = useQuery({ queryKey: ['contacts', id], queryFn: () => fetchContacts(id) })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['contacts', id] }),
      queryClient.invalidateQueries({ queryKey: ['contact-preview', id] }),
      queryClient.invalidateQueries({ queryKey: ['proposal', id] }),
      queryClient.invalidateQueries({ queryKey: ['client', id] }),
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
      // Envio desfeito/registrado aqui também muda a Fila do dia (e o contador do topo).
      queryClient.invalidateQueries({ queryKey: ['queue'] }),
      queryClient.invalidateQueries({ queryKey: ['timeline', id] }),
      queryClient.invalidateQueries({ queryKey: ['videos'] }),
    ])

  const block = useMutation({
    mutationFn: () => addClientToDoNotContact(id, 'Marcado no cadastro'),
    onSuccess: refresh,
  })

  if (client.isPending) return <p className={forms.hint}>Carregando…</p>
  if (client.isError) {
    return (
      <section>
        <ClientHeader title="Cliente" clientId={id} />
        <p className={forms.alert} role="alert">
          {toProblem(client.error).detail}
        </p>
      </section>
    )
  }

  const c = client.data
  const history = contacts.data ?? []
  const firstContactDone = history.some((h) => h.kind === 'AMOSTRA' && !h.undone)

  const confirmBlock = () => {
    if (
      window.confirm(
        `Colocar ${c.businessName} na lista "não contatar"? O telefone (e o place_id, se houver) ficam bloqueados para qualquer envio.`,
      )
    ) {
      block.mutate()
    }
  }

  return (
    <section>
      <ClientHeader title={c.businessName} meta={clientMeta(c)} clientId={id} />

      <div className={styles.layout}>
        {c.doNotContact && (
          <p className={styles.dnc} role="alert">
            Este cliente está na lista “não contatar”. Para tirar, use <Link to="/configuracoes">Configurações</Link>.
          </p>
        )}

        {sent && (
          <SentNotice
            key={sent.sent.contactId}
            state={sent}
            onUndone={() => {
              setSent(null)
              void refresh()
            }}
            onDismiss={() => setSent(null)}
          />
        )}

        {contacts.isSuccess &&
          (firstContactDone ? (
            <ConversationPanel
              clientId={id}
              locale={c.locale}
              onSent={(state) => {
                setSent(state)
                void refresh()
              }}
            />
          ) : (
            <FirstContactPanel
              clientId={id}
              businessName={c.businessName}
              onSent={(state) => {
                setSent(state)
                void refresh()
              }}
            />
          ))}

        {(c.status === 'AMOSTRA_ACEITA' || c.status === 'VIDEO_ENVIADO') && (
          <VideoPanel
            clientId={id}
            businessName={c.businessName}
            onSent={(state) => {
              setSent(state)
              void refresh()
            }}
          />
        )}

        {firstContactDone && (
          <ProposalPanel
            clientId={id}
            closed={c.status === 'FECHADO'}
            onSent={(state) => {
              setSent(state)
              void refresh()
            }}
          />
        )}

        <ContactHistory contacts={history} />

        {!c.doNotContact && (
          <div className={forms.actions}>
            <button type="button" className={forms.buttonDanger} onClick={confirmBlock} disabled={block.isPending}>
              Não contatar este cliente
            </button>
            <span className={forms.hint}>Pedido de parada (LGPD): bloqueia na hora qualquer envio.</span>
          </div>
        )}
        {block.isError && (
          <p className={forms.alert} role="alert">
            {toProblem(block.error).detail}
          </p>
        )}
      </div>
    </section>
  )
}
