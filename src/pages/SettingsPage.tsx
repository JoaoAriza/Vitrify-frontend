import { ChangePasswordForm } from '../settings/ChangePasswordForm'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  return (
    <section>
      <h1 className={styles.title}>Configurações</h1>

      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Trocar senha</h2>
        <ChangePasswordForm />
      </div>
    </section>
  )
}
