import type { ReactElement } from 'react'

export type NavIcon = 'painel' | 'buscas' | 'fila' | 'respostas' | 'clientes' | 'relatorios'

/** Ícones do menu lateral: traço na cor do texto, 20 px. */
function icon(children: ReactElement) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export const NAV_ICONS: Record<NavIcon, ReactElement> = {
  painel: icon(
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>,
  ),
  buscas: icon(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>,
  ),
  fila: icon(
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </>,
  ),
  respostas: icon(
    <>
      <path d="M21 11.5a8 8 0 0 1-8 8H4l2.2-3A8 8 0 1 1 21 11.5z" />
      <path d="M9.5 11.8l2.3 2.3 4-4.2" />
    </>,
  ),
  clientes: icon(
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7" />
      <path d="M16 4.1a4 4 0 0 1 0 7.8M22 21c0-3.2-2-5.9-5-6.7" />
    </>,
  ),
  relatorios: icon(
    <>
      <path d="M3 21h18" />
      <rect x="5" y="11" width="3" height="7" rx="0.5" />
      <rect x="10.5" y="6" width="3" height="12" rx="0.5" />
      <rect x="16" y="14" width="3" height="4" rx="0.5" />
    </>,
  ),
}
