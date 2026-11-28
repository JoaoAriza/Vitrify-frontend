import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { updateSettings, type Settings } from '../api/settings'
import forms from '../styles/forms.module.css'

function schemaFor(hardCap: number) {
  return z.object({
    senderName: z.string().max(120),
    senderCompany: z.string().max(120),
    dailySendCap: z.coerce
      .number<string | number>()
      .int('Número inteiro.')
      .min(1, 'No mínimo 1 por dia.')
      .max(hardCap, `No máximo ${hardCap} por dia (teto fixo no código).`),
    minSendIntervalMinutes: z.coerce
      .number<string | number>()
      .int('Número inteiro.')
      .min(0, 'Não pode ser negativo.')
      .max(120, 'No máximo 120 minutos.'),
    noResponseDays: z.coerce
      .number<string | number>()
      .int('Número inteiro.')
      .min(1, 'No mínimo 1 dia.')
      .max(90, 'No máximo 90 dias.'),
  })
}

type Values = z.input<ReturnType<typeof schemaFor>>

/** Remetente ({{meuNome}}, {{minhaEmpresa}}) e a trava do primeiro contato (HANDOFF §4.8). */
export function SenderSettingsForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [saved, setSaved] = useState(false)
  const form = useForm<Values, unknown, z.output<ReturnType<typeof schemaFor>>>({
    resolver: zodResolver(schemaFor(settings.hardDailyCap)),
    defaultValues: {
      senderName: settings.senderName ?? '',
      senderCompany: settings.senderCompany ?? '',
      dailySendCap: settings.dailySendCap,
      minSendIntervalMinutes: settings.minSendIntervalMinutes,
      noResponseDays: settings.noResponseDays,
    },
  })

  const save = useMutation({
    mutationFn: (values: z.output<ReturnType<typeof schemaFor>>) =>
      updateSettings({ ...values, signature: settings.signature }),
    onMutate: () => setSaved(false),
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated)
      queryClient.invalidateQueries({ queryKey: ['contact-preview'] })
      queryClient.invalidateQueries({ queryKey: ['queue'] })
      form.reset({
        senderName: updated.senderName ?? '',
        senderCompany: updated.senderCompany ?? '',
        dailySendCap: updated.dailySendCap,
        minSendIntervalMinutes: updated.minSendIntervalMinutes,
        noResponseDays: updated.noResponseDays,
      })
      setSaved(true)
    },
    onError: (error) => {
      const problem = toProblem(error)
      for (const [field, message] of Object.entries(problem.errors)) {
        form.setError(field as keyof Values, { message })
      }
      if (Object.keys(problem.errors).length === 0) form.setError('root', { message: problem.detail })
    },
  })

  const { errors } = form.formState

  return (
    <form className={forms.form} onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
      {saved && (
        <p className={forms.success} role="status">
          Configurações salvas.
        </p>
      )}
      {errors.root && (
        <p className={forms.alert} role="alert">
          {errors.root.message}
        </p>
      )}

      <div className={forms.field}>
        <label className={forms.label} htmlFor="senderName">
          Meu nome
        </label>
        <input id="senderName" className={forms.input} {...form.register('senderName')} />
        <span className={forms.hint}>Entra no lugar de {'{{meuNome}}'} nas mensagens.</span>
      </div>
      <div className={forms.field}>
        <label className={forms.label} htmlFor="senderCompany">
          Minha empresa
        </label>
        <input id="senderCompany" className={forms.input} {...form.register('senderCompany')} />
        <span className={forms.hint}>Entra no lugar de {'{{minhaEmpresa}}'}.</span>
      </div>
      <div className={forms.field}>
        <label className={forms.label} htmlFor="dailySendCap">
          Primeiros contatos por dia
        </label>
        <input
          id="dailySendCap"
          type="number"
          min={1}
          max={settings.hardDailyCap}
          className={forms.input}
          {...form.register('dailySendCap')}
        />
        <span className={forms.hint}>
          De 1 a {settings.hardDailyCap} (teto fixo no código). Conversas e vídeo não contam. “Hoje” é no fuso{' '}
          {settings.ownerTimeZone}.
        </span>
        {errors.dailySendCap && <span className={forms.error}>{errors.dailySendCap.message}</span>}
      </div>
      <div className={forms.field}>
        <label className={forms.label} htmlFor="minSendIntervalMinutes">
          Intervalo mínimo entre primeiros contatos (minutos)
        </label>
        <input
          id="minSendIntervalMinutes"
          type="number"
          min={0}
          max={120}
          className={forms.input}
          {...form.register('minSendIntervalMinutes')}
        />
        {errors.minSendIntervalMinutes && <span className={forms.error}>{errors.minSendIntervalMinutes.message}</span>}
      </div>
      <div className={forms.field}>
        <label className={forms.label} htmlFor="noResponseDays">
          Dias até “sem resposta”
        </label>
        <input id="noResponseDays" type="number" min={1} max={90} className={forms.input} {...form.register('noResponseDays')} />
        <span className={forms.hint}>Sem nenhuma atualização depois do contato, o cliente vira “sem resposta” sozinho.</span>
        {errors.noResponseDays && <span className={forms.error}>{errors.noResponseDays.message}</span>}
      </div>

      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}
