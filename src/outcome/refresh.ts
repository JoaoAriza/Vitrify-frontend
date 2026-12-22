import type { QueryClient } from '@tanstack/react-query'
import { ANSWERS_KEY } from '../api/answers'
import { PENDING_VIDEOS_KEY } from '../api/videos'

/** Resposta, resultado ou nota registrados (ou desfeitos): tudo o que mostra a situação do cliente. */
export function refreshAfterAnswer(queryClient: QueryClient, clientId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['timeline', clientId] }),
    queryClient.invalidateQueries({ queryKey: ['client', clientId] }),
    queryClient.invalidateQueries({ queryKey: ['clients'] }),
    queryClient.invalidateQueries({ queryKey: ['contact-preview', clientId] }),
    queryClient.invalidateQueries({ queryKey: ['proposal', clientId] }), // respondeu libera, recusou impede
    queryClient.invalidateQueries({ queryKey: PENDING_VIDEOS_KEY }),
    queryClient.invalidateQueries({ queryKey: ['queue'] }), // recusas mexem no freio
    queryClient.invalidateQueries({ queryKey: ANSWERS_KEY }),
  ])
}
