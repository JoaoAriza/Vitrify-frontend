import { useMemo, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ANSWERS_KEY, fetchAnswers, undoAnswer, type RegisteredAnswer, type WaitingClient } from '../api/answers'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import { STATUS_LABELS } from '../clients/constants'
import { formatDateTime } from '../contact/format'
import {
  answerLabel,
  MAIN_ANSWERS,
  matchesSearch,
  OTHER_ANSWERS,
  registerQuickAnswer,
  type QuickAnswer,
} from '../outcome/quickAnswers'
import { refreshAfterAnswer } from '../outcome/refresh'
import { useQueueToday } from '../queue/useQueueToday'
import forms from '../styles/forms.module.css'
import styles from '../outcome/Answers.module.css'

const DAY = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

/** O que registrei nesta visita: a linha fica no lugar, com o "Desfazer". */
interface Done {
  id: string
  client: WaitingClient
  answer: QuickAnswer
  day: string | null
}

/** Hoje, na hora daqui: "2026-12-22". */
function today(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

function dayLabel(day: string): string {
  return DAY.format(new Date(`${day}T12:00:00`))
}

/** O motivo do backend: o do campo (data) diz mais que o geral. */
function reasonOf(error: unknown): string {
  const problem = toProblem(error)
  return Object.values(problem.errors)[0] ?? problem.detail
}

/**
 * Tela "Respostas": quem recebeu o primeiro contato, e um clique registra o que respondeu. A linha
 * registrada não sai do lugar enquanto a tela está aberta: se saísse, a de baixo subiria para o mouse
 * e um clique duplo registraria a resposta no cliente errado.
 */
export function AnswersPage() {
  const [search, setSearch] = useState('')
  const [withSilent, setWithSilent] = useState(false)
  const [day, setDay] = useState('')
  const [done, setDone] = useState<Record<string, Done>>({})

  const answers = useQuery({ queryKey: ANSWERS_KEY, queryFn: fetchAnswers })
  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const queue = useQueueToday()

  const forget = (clientId: string) =>
    setDone((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== clientId)))

  const waiting = answers.data?.waiting
  const all = useMemo(() => {
    const rows = new Map((waiting ?? []).map((c) => [c.clientId, c]))
    for (const { client } of Object.values(done)) {
      if (!rows.has(client.clientId)) rows.set(client.clientId, client)
    }
    return [...rows.values()].sort(
      (a, b) => b.sentAt.localeCompare(a.sentAt) || a.businessName.localeCompare(b.businessName),
    )
  }, [waiting, done])

  const countryName = (code: string) => countries.data?.find((c) => c.code === code)?.name ?? code
  const silent = all.filter((c) => c.status === 'SEM_RESPOSTA').length
  const searching = search.trim() !== ''
  const rows = all.filter(
    (c) =>
      // Quem procuro pelo nome pode já ter virado "sem resposta": a busca olha todos.
      (searching || withSilent || c.status !== 'SEM_RESPOSTA' || done[c.clientId]) &&
      matchesSearch(c, countryName(c.countryCode), search),
  )

  return (
    <section>
      <h1 className={styles.title}>Respostas</h1>
      <p className={forms.hint}>
        Um clique registra o que o cliente respondeu. Para “fechou” ou outro motivo, abra o nome: o Histórico tem o
        formulário completo.
      </p>

      <div className={styles.toolbar}>
        <input
          type="search"
          className={`${forms.input} ${styles.search}`}
          placeholder="Buscar por nome, telefone, cidade ou país"
          aria-label="Buscar quem respondeu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className={forms.checkbox}>
          <input type="checkbox" checked={withSilent} onChange={(e) => setWithSilent(e.target.checked)} />
          Mostrar os “sem resposta” ({silent})
        </label>
        <div className={styles.day} data-fixed={day !== ''}>
          <label htmlFor="answer-day">Data da resposta</label>
          <input
            id="answer-day"
            type="date"
            className={forms.input}
            max={today()}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          {day === '' ? (
            <span className={forms.hint}>Vazio = hoje.</span>
          ) : (
            <>
              <span>Vale para todos os cliques.</span>
              <button type="button" className={forms.linkButton} onClick={() => setDay('')}>
                Voltar para hoje
              </button>
            </>
          )}
        </div>
      </div>

      {answers.isPending && <p className={forms.hint}>Carregando…</p>}
      {answers.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(answers.error).detail}
        </p>
      )}

      {answers.data && (
        <div className={styles.layout}>
          <div>
            {rows.length === 0 ? (
              <p className={styles.empty}>
                {searching ? 'Ninguém encontrado com essa busca.' : 'Ninguém esperando resposta.'}
              </p>
            ) : (
              <ul className={styles.list} aria-label="Esperando resposta">
                {rows.map((client) => (
                  <AnswerRow
                    key={client.clientId}
                    client={client}
                    day={day || null}
                    done={done[client.clientId]}
                    onDone={(entry) => setDone((current) => ({ ...current, [client.clientId]: entry }))}
                    onReopen={() => forget(client.clientId)}
                  />
                ))}
              </ul>
            )}
          </div>

          <aside className={styles.side}>
            {queue.data?.brakeActive && <p className={forms.warning}>{queue.data.brakeReason}</p>}
            <h2 className={styles.sideTitle}>Registradas nas últimas 24 h</h2>
            {answers.data.recent.length === 0 ? (
              <p className={forms.hint}>Nada ainda. O que você registrar aparece aqui, com “Desfazer”.</p>
            ) : (
              <ul className={styles.recent} aria-label="Registradas nas últimas 24 h">
                {answers.data.recent.map((entry) => (
                  <RecentItem key={entry.id} entry={entry} onUndone={() => forget(entry.clientId)} />
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}

interface AnswerRowProps {
  client: WaitingClient
  day: string | null
  done: Done | undefined
  onDone: (done: Done) => void
  /** Desfeito, ou o cliente respondeu outra coisa depois: os botões voltam. */
  onReopen: () => void
}

function AnswerRow({ client, day, done, onDone, onReopen }: AnswerRowProps) {
  const queryClient = useQueryClient()
  const refresh = () => void refreshAfterAnswer(queryClient, client.clientId)

  const register = useMutation({
    mutationFn: (answer: QuickAnswer) => registerQuickAnswer(client.clientId, answer, day),
    onSuccess: (id, answer) => {
      onDone({ id, client, answer, day })
      refresh()
    },
  })
  const undo = useMutation({
    mutationFn: (id: string) => undoAnswer(id),
    onSuccess: () => {
      register.reset()
      onReopen()
      refresh()
    },
  })

  const chooseOther = (e: ChangeEvent<HTMLSelectElement>) => {
    const answer = OTHER_ANSWERS.find((a) => a.key === e.target.value)
    if (answer) register.mutate(answer)
  }
  const error = register.error ?? undo.error
  const stillWaiting = done?.answer.result === 'RESPONDEU' || done?.answer.result === 'AMOSTRA_ACEITA'

  return (
    <li className={styles.row}>
      <div className={styles.who}>
        <Link to={`/clientes/${client.clientId}/historico`}>{client.businessName}</Link>
        <span className={forms.hint}>
          {client.city} · {client.countryCode}
        </span>
        <span className={forms.hint}>{client.phoneInternational}</span>
        {!done && client.status !== 'ENVIADO' && <span className={styles.status}>{STATUS_LABELS[client.status]}</span>}
        <span className={`${forms.hint} ${styles.sent}`}>Enviado em {formatDateTime(client.sentAt)}</span>
      </div>

      <div className={styles.answer}>
        {/* Escondidos, os botões seguram a altura da linha: nada muda de lugar depois do clique. */}
        <div
          className={`${styles.buttons} ${done ? styles.hidden : ''}`}
          role="group"
          aria-label={`Resposta de ${client.businessName}`}
        >
          {MAIN_ANSWERS.map((answer) => (
            <button
              key={answer.key}
              type="button"
              className={forms.buttonGhost}
              disabled={register.isPending || done !== undefined}
              onClick={() => register.mutate(answer)}
            >
              {answer.label}
            </button>
          ))}
          <select
            className={`${forms.input} ${styles.other}`}
            aria-label="Outra resposta"
            value=""
            disabled={register.isPending || done !== undefined}
            onChange={chooseOther}
          >
            <option value="">Outra resposta…</option>
            {OTHER_ANSWERS.map((answer) => (
              <option key={answer.key} value={answer.key}>
                {answer.label}
              </option>
            ))}
          </select>
        </div>
        {done && (
          <div className={styles.done}>
            <span role="status">
              Registrado: <strong>{answerLabel(done.answer.result, done.answer.refusalReason)}</strong>
              {done.day && `, em ${dayLabel(done.day)}`}
            </span>
            <span className={styles.doneActions}>
              {stillWaiting && (
                <button type="button" className={forms.linkButton} onClick={onReopen}>
                  Registrar outra
                </button>
              )}
              <button
                type="button"
                className={forms.linkButton}
                disabled={undo.isPending}
                onClick={() => undo.mutate(done.id)}
              >
                Desfazer
              </button>
            </span>
          </div>
        )}
      </div>
      {error && (
        <p className={`${forms.error} ${styles.rowError}`} role="alert">
          {reasonOf(error)}
        </p>
      )}
    </li>
  )
}

function RecentItem({ entry, onUndone }: { entry: RegisteredAnswer; onUndone: () => void }) {
  const queryClient = useQueryClient()
  const undo = useMutation({
    mutationFn: () => undoAnswer(entry.id),
    onSuccess: () => {
      onUndone()
      void refreshAfterAnswer(queryClient, entry.clientId)
    },
  })
  return (
    <li className={styles.recentItem}>
      <Link to={`/clientes/${entry.clientId}/historico`}>{entry.businessName}</Link>
      <span className={forms.hint}>
        {answerLabel(entry.answer, entry.refusalReason)} · resposta de {DAY.format(new Date(entry.answeredAt))}
      </span>
      {entry.undoable && (
        <button
          type="button"
          className={forms.linkButton}
          disabled={undo.isPending}
          aria-label={`Desfazer: ${entry.businessName}`}
          onClick={() => undo.mutate()}
        >
          Desfazer
        </button>
      )}
      {undo.isError && (
        <span className={forms.error} role="alert">
          {toProblem(undo.error).detail}
        </span>
      )}
    </li>
  )
}
