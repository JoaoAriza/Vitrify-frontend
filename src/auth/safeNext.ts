/**
 * Para onde voltar depois do login (`/login?next=...`). Só aceita caminho interno:
 * `//evil.com` ou `https://…` viraria open redirect.
 */
export function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  if (raw === '/login' || raw.startsWith('/login?')) return '/'
  return raw
}
