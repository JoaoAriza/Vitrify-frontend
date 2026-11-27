import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { changePassword } from '../api/auth'
import { toProblem } from '../api/problem'
import { meQueryKey } from '../auth/useMe'
import { charCount, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, utf8Bytes } from '../auth/passwordPolicy'
import forms from '../styles/forms.module.css'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual.'),
    newPassword: z
      .string()
      .refine((v) => charCount(v) >= PASSWORD_MIN_LENGTH, {
        error: `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
      })
      .refine((v) => utf8Bytes(v) <= PASSWORD_MAX_BYTES, {
        error: `A senha pode ter no máximo ${PASSWORD_MAX_BYTES} bytes (acentos contam 2).`,
      }),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'As senhas não conferem.',
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    error: 'A nova senha precisa ser diferente da atual.',
  })

type PasswordForm = z.infer<typeof schema>

const FIELDS: ReadonlyArray<keyof PasswordForm> = ['currentPassword', 'newPassword', 'confirmPassword']

export function ChangePasswordForm() {
  const queryClient = useQueryClient()
  const [saved, setSaved] = useState(false)

  const form = useForm<PasswordForm>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: PasswordForm) => changePassword(values.currentPassword, values.newPassword),
    onMutate: () => setSaved(false),
    onSuccess: () => {
      form.reset()
      setSaved(true)
      // Tira o aviso de "senha inicial" do topo.
      queryClient.invalidateQueries({ queryKey: meQueryKey })
    },
    onError: (error) => {
      const problem = toProblem(error)
      let mapped = false
      for (const field of FIELDS) {
        const message = problem.errors[field]
        if (message) {
          form.setError(field, { message })
          mapped = true
        }
      }
      if (!mapped) form.setError('root', { message: problem.detail })
    },
  })

  const { errors } = form.formState

  return (
    <form className={forms.form} onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
      {saved && (
        <p className={forms.success} role="status">
          Senha alterada.
        </p>
      )}
      {errors.root && (
        <p className={forms.alert} role="alert">
          {errors.root.message}
        </p>
      )}

      <div className={forms.field}>
        <label className={forms.label} htmlFor="currentPassword">
          Senha atual
        </label>
        <input
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          className={forms.input}
          aria-invalid={errors.currentPassword ? 'true' : 'false'}
          {...form.register('currentPassword')}
        />
        {errors.currentPassword && <span className={forms.error}>{errors.currentPassword.message}</span>}
      </div>

      <div className={forms.field}>
        <label className={forms.label} htmlFor="newPassword">
          Nova senha
        </label>
        <input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          className={forms.input}
          aria-invalid={errors.newPassword ? 'true' : 'false'}
          aria-describedby="newPasswordHint"
          {...form.register('newPassword')}
        />
        <span id="newPasswordHint" className={forms.hint}>
          Mínimo de {PASSWORD_MIN_LENGTH} caracteres. Uma frase longa vale mais que símbolos.
        </span>
        {errors.newPassword && <span className={forms.error}>{errors.newPassword.message}</span>}
      </div>

      <div className={forms.field}>
        <label className={forms.label} htmlFor="confirmPassword">
          Confirmar nova senha
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          className={forms.input}
          aria-invalid={errors.confirmPassword ? 'true' : 'false'}
          {...form.register('confirmPassword')}
        />
        {errors.confirmPassword && <span className={forms.error}>{errors.confirmPassword.message}</span>}
      </div>

      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={mutation.isPending}>
          {mutation.isPending ? 'Salvando…' : 'Trocar senha'}
        </button>
      </div>
    </form>
  )
}
