import { useQuery } from '@tanstack/react-query'
import { fetchMe } from '../api/auth'

export const meQueryKey = ['auth', 'me'] as const

/** Sessão atual. `data === null` = não logado. */
export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: fetchMe,
    staleTime: 5 * 60_000,
  })
}
