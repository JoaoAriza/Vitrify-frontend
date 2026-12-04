import { useQuery } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { fetchSettings } from '../api/settings'
import { TierPricesManager } from '../proposal/TierPricesManager'
import { ChangePasswordForm } from '../settings/ChangePasswordForm'
import { DoNotContactManager } from '../settings/DoNotContactManager'
import { MapsLimitForm } from '../settings/MapsLimitForm'
import { QueueSettingsForm } from '../settings/QueueSettingsForm'
import { SenderSettingsForm } from '../settings/SenderSettingsForm'
import { TemplatesManager } from '../settings/TemplatesManager'
import forms from '../styles/forms.module.css'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  const settings = useQuery({ queryKey: ['settings'], queryFn: fetchSettings })

  return (
    <section>
      <h1 className={styles.title}>Configurações</h1>

      <div className={styles.grid}>
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Remetente e limites</h2>
          {settings.isPending && <p className={forms.hint}>Carregando…</p>}
          {settings.isError && (
            <p className={forms.alert} role="alert">
              {toProblem(settings.error).detail}
            </p>
          )}
          {settings.data && <SenderSettingsForm settings={settings.data} />}
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Trocar senha</h2>
          <ChangePasswordForm />
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Limites de consulta</h2>
          {settings.data && <MapsLimitForm settings={settings.data} />}
        </div>

        <div className={`${styles.card} ${styles.wide}`}>
          <h2 className={styles.cardTitle}>Fila do dia</h2>
          {settings.data && <QueueSettingsForm settings={settings.data} />}
        </div>

        <div className={`${styles.card} ${styles.wide}`}>
          <h2 className={styles.cardTitle}>Preços por nível</h2>
          <TierPricesManager />
        </div>

        <div className={`${styles.card} ${styles.wide}`}>
          <h2 className={styles.cardTitle}>Templates de mensagem</h2>
          <TemplatesManager />
        </div>

        <div className={`${styles.card} ${styles.wide}`}>
          <h2 className={styles.cardTitle}>Não contatar</h2>
          <DoNotContactManager />
        </div>
      </div>
    </section>
  )
}
