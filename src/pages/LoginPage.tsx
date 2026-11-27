import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { login } from '../api/auth'
import { toProblem, type Problem } from '../api/problem'
import { meQueryKey, useMe } from '../auth/useMe'
import { safeNext } from '../auth/safeNext'
import forms from '../styles/forms.module.css'
import styles from './LoginPage.module.css'

const schema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
})

type LoginForm = z.infer<typeof schema>

function errorMessage(problem: Problem): string {
  switch (problem.status) {
    case 401:
      return 'E-mail ou senha inválidos.'
    case 429:
      return problem.retryAfter
        ? `Muitas tentativas de login. Tente novamente em ${problem.retryAfter} s.`
        : problem.detail
    default:
      return problem.detail
  }
}

export function LoginPage() {
  const me = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const form = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: LoginForm) => login(values.email, values.password),
    onSuccess: (user) => {
      queryClient.setQueryData(meQueryKey, user)
      navigate(next, { replace: true })
    },
    onError: () => form.resetField('password'),
  })

  // Já logado (ex.: abriu /login em outra aba): segue direto.
  if (me.data) return <Navigate to={next} replace />

  const { errors } = form.formState

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.brand}>
          <img src="/favicon.svg" alt="" width={32} height={32} />
          Vitrify
        </h1>

        <form className={forms.form} onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
          {mutation.isError && (
            <p className={forms.alert} role="alert">
              {errorMessage(toProblem(mutation.error))}
            </p>
          )}

          <div className={forms.field}>
            <label className={forms.label} htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              autoFocus
              className={forms.input}
              aria-invalid={errors.email ? 'true' : 'false'}
              {...form.register('email')}
            />
            {errors.email && <span className={forms.error}>{errors.email.message}</span>}
          </div>

          <div className={forms.field}>
            <label className={forms.label} htmlFor="password">
              Senha
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className={forms.input}
              aria-invalid={errors.password ? 'true' : 'false'}
              {...form.register('password')}
            />
            {errors.password && <span className={forms.error}>{errors.password.message}</span>}
          </div>

          <button type="submit" className={forms.button} disabled={mutation.isPending}>
            {mutation.isPending ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  )
}
