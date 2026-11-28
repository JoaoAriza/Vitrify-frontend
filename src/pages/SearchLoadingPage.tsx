import forms from '../styles/forms.module.css'

/** O que a aba nova mostra enquanto a busca é criada (aberta dentro do clique em "Buscar"). */
export function SearchLoadingPage() {
  return (
    <section>
      <h1 style={{ margin: '0 0 var(--space-3)', fontSize: '1.5rem' }}>Buscando no Google…</h1>
      <p className={forms.hint}>Esta aba vai para os resultados assim que a busca começar.</p>
    </section>
  )
}
