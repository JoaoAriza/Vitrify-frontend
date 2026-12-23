import forms from '../styles/forms.module.css'

/**
 * Por que este primeiro contato sai diferente. A ficha do Google só foi lida na importação (reler custa uma
 * consulta), por isso o convite a conferir se o horário ainda falta.
 */
export function MissingHoursNote({ mapsUri }: { mapsUri: string | null }) {
  return (
    <p className={forms.warning}>
      A ficha do Google estava sem horário: sai só texto, com esse aviso.{' '}
      {mapsUri && (
        <>
          Antes de enviar, veja se ainda falta{' '}
          <a href={mapsUri} target="_blank" rel="noopener noreferrer">
            na ficha do Google
          </a>
          ; se já colocaram, desmarque no cadastro.
        </>
      )}
    </p>
  )
}
