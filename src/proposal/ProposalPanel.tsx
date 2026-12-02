import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toProblem } from '../api/problem'
import {
  fetchProposalOptions,
  previewProposal,
  sendProposal,
  type ProposalInput,
  type ProposalOptions,
} from '../api/proposals'
import { formatDateTime } from '../contact/format'
import type { SentState } from '../contact/SentNotice'
import { openBlankTab, sendTabTo } from '../contact/whatsapp'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import contact from '../contact/Contact.module.css'
import forms from '../styles/forms.module.css'
import { amountText, formatPrice, formatRange, formatTierPrice, parseAmount } from './format'
import styles from './Proposal.module.css'

interface ProposalPanelProps {
  clientId: string
  /** Já fechou: o painel começa pelo próximo nível, não pelo site que ele já tem. */
  closed: boolean
  onSent: (state: SentState) => void
}

/** Proposta de preço pelo WhatsApp, no idioma do cliente, depois que ele respondeu. */
export function ProposalPanel({ clientId, closed, onSent }: ProposalPanelProps) {
  const options = useQuery({ queryKey: ['proposal', clientId], queryFn: () => fetchProposalOptions(clientId) })

  return (
    <section className={contact.panel} aria-labelledby="proposal-title">
      <div className={contact.panelHeader}>
        <h2 id="proposal-title" className={contact.panelTitle}>
          Proposta
        </h2>
        <span className={forms.hint}>Nível e preço · não conta no limite diário</span>
      </div>
      {options.isPending && <p className={forms.hint}>Carregando…</p>}
      {options.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(options.error).detail}
        </p>
      )}
      {options.data && <LastSent options={options.data} />}
      {options.data &&
        (options.data.blockers.length > 0 ? (
          <Blockers items={options.data.blockers} />
        ) : (
          <ProposalForm clientId={clientId} options={options.data} closed={closed} onSent={onSent} />
        ))}
    </section>
  )
}

function Blockers({ items }: { items: string[] }) {
  return (
    <ul className={contact.blockers} aria-label="O que impede a proposta">
      {items.map((b) => (
        <li key={b}>{b}</li>
      ))}
    </ul>
  )
}

function LastSent({ options }: { options: ProposalOptions }) {
  const { last } = options
  if (!last) return null
  const parts = [
    last.setup !== null && formatPrice(last.setup, last.currency),
    last.monthly !== null && `${formatPrice(last.monthly, last.currency)}/mês`,
  ].filter(Boolean)
  return (
    <p className={forms.hint}>
      Última proposta: nível {last.tier}, {parts.join(' + ')}, em {formatDateTime(last.sentAt)}.
    </p>
  )
}

interface ProposalFormProps extends ProposalPanelProps {
  options: ProposalOptions
}

function ProposalForm({ clientId, options, closed, onSent }: ProposalFormProps) {
  const { currency, last, tiers } = options

  /** A última proposta deste nível, ou o mínimo da tabela. */
  const startingPrice = (number: number) => {
    if (last?.tier === number) return { setup: amountText(last.setup), monthly: amountText(last.monthly) }
    const price = tiers.find((t) => t.number === number)?.price
    return { setup: amountText(price?.setupMin), monthly: amountText(price?.monthlyMin) }
  }

  const [form, setForm] = useState(() => {
    const tier = closed ? options.suggestedTier : (last?.tier ?? 1)
    return { tier, ...startingPrice(tier) }
  })
  const [error, setError] = useState<string | null>(null)

  const input: ProposalInput = { tier: form.tier, setup: parseAmount(form.setup), monthly: parseAmount(form.monthly) }
  const hasPrice = input.setup !== null || input.monthly !== null
  const key = JSON.stringify(input)
  const previewKey = useDebouncedValue(key, 300)
  const preview = useQuery({
    queryKey: ['proposal-preview', clientId, previewKey],
    queryFn: () => previewProposal(clientId, JSON.parse(previewKey) as ProposalInput),
    enabled: hasPrice,
  })

  const send = useMutation({
    mutationFn: async () => {
      const tab = openBlankTab()
      try {
        const sent = await sendProposal(clientId, input)
        return { sent, copied: false, tabOpened: sendTabTo(tab, sent.url) }
      } catch (e) {
        tab?.close()
        throw e
      }
    },
    onMutate: () => setError(null),
    onSuccess: onSent,
    onError: (e) => setError(toProblem(e).detail),
  })

  const selected = tiers.find((t) => t.number === form.tier)!
  const shown = hasPrice && previewKey === key ? preview.data : undefined
  const problem = preview.isError ? toProblem(preview.error) : null
  const canSend = shown !== undefined && shown.message !== null && shown.blockers.length === 0

  return (
    <>
      <fieldset className={styles.tiers}>
        <legend className={forms.label}>Nível</legend>
        {tiers.map((t) => (
          <label key={t.number} className={`${styles.tier} ${t.number === form.tier ? styles.selected : ''}`}>
            <input
              type="radio"
              name="proposal-tier"
              checked={t.number === form.tier}
              onChange={() => setForm({ tier: t.number, ...startingPrice(t.number) })}
            />
            <span className={styles.tierName}>
              {t.number} · {t.name}
              {t.number === options.suggestedTier && <span className={styles.tag}>sugerido</span>}
            </span>
            <span className={styles.tierPrice}>{t.price ? formatTierPrice(t.price, currency) : 'sem preço na tabela'}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.details}>
        <p>
          <strong>Quando oferecer:</strong> {selected.trigger}
        </p>
        {form.tier === options.suggestedTier && (
          <p>
            <strong>Por que é o sugerido:</strong> {options.suggestionReason}.
          </p>
        )}
        <p>
          <strong>Hospedagem para você:</strong> {selected.infraCost}
        </p>
        {form.tier > 1 && (
          <p>
            O Vitrify gera só o site do nível 1. O sistema dos níveis 2 a 5 é feito à parte: combine o prazo com o
            cliente antes de fechar.
          </p>
        )}
      </div>

      {!options.hasPriceTable && (
        <p className={forms.warning}>
          {options.countryName} ainda não tem tabela de preços: digite os valores ou preencha a tabela em{' '}
          <Link to="/configuracoes">Configurações</Link>.
        </p>
      )}

      <div className={styles.values}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="proposal-setup">
            Criação, pagamento único ({currency})
          </label>
          <input
            id="proposal-setup"
            type="number"
            min={0}
            step="0.01"
            className={forms.input}
            value={form.setup}
            onChange={(e) => setForm({ ...form, setup: e.target.value })}
          />
          <span className={forms.hint}>
            {selected.price
              ? `Tabela: ${formatRange(selected.price.setupMin, selected.price.setupMax, currency)}.`
              : 'Vazio = não cobra.'}
          </span>
          {problem?.errors.setup && <span className={forms.error}>{problem.errors.setup}</span>}
        </div>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="proposal-monthly">
            Mensalidade ({currency})
          </label>
          <input
            id="proposal-monthly"
            type="number"
            min={0}
            step="0.01"
            className={forms.input}
            value={form.monthly}
            onChange={(e) => setForm({ ...form, monthly: e.target.value })}
          />
          <span className={forms.hint}>
            {selected.price
              ? `Tabela: ${formatRange(selected.price.monthlyMin, selected.price.monthlyMax, currency)}. Vazio = sem mensalidade.`
              : 'Vazio = sem mensalidade.'}
          </span>
          {problem?.errors.monthly && <span className={forms.error}>{problem.errors.monthly}</span>}
        </div>
      </div>

      {!hasPrice && <p className={forms.hint}>Informe a criação, a mensalidade ou as duas para ver a mensagem.</p>}
      {shown?.message && (
        <p className={contact.messageText} aria-label="Mensagem da proposta">
          {shown.message}
        </p>
      )}
      {shown && shown.blockers.length > 0 && <Blockers items={shown.blockers} />}
      {problem && Object.keys(problem.errors).length === 0 && (
        <p className={forms.alert} role="alert">
          {problem.detail}
        </p>
      )}

      <div className={forms.actions}>
        <button
          type="button"
          className={forms.button}
          disabled={!canSend || send.isPending}
          onClick={() => send.mutate()}
        >
          {send.isPending ? 'Abrindo…' : 'Enviar proposta'}
        </button>
        <span className={forms.hint}>Abre a conversa com o texto pronto; quem envia é você.</span>
      </div>
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
    </>
  )
}
