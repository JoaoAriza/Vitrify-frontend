import forms from '../styles/forms.module.css'

interface DeadSiteNoteProps {
  /** O domínio que não existe mais, como aparece na mensagem. */
  site: string
  mapsUri: string | null
}

/**
 * Por que este primeiro contato sai diferente. O domínio é conferido de novo na hora do envio; a ficha do
 * Google só foi lida na importação, por isso o convite a conferir se o link ainda está lá.
 */
export function DeadSiteNote({ site, mapsUri }: DeadSiteNoteProps) {
  return (
    <p className={forms.warning}>
      O link do site no Google leva a {site}, que está fora do ar: sai só texto, com esse aviso.{' '}
      {mapsUri && (
        <>
          Antes de enviar, veja se o link ainda está{' '}
          <a href={mapsUri} target="_blank" rel="noopener noreferrer">
            na ficha do Google
          </a>
          .
        </>
      )}
    </p>
  )
}
