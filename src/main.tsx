import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { setUnauthorizedHandler } from './api/client'
import { meQueryKey } from './auth/useMe'
import { queryClient } from './queryClient'
import { router } from './router'
import './index.css'

// Sessão expirou no meio do uso (8h ociosa): zera o "me" e o RequireAuth leva ao login.
setUnauthorizedHandler(() => queryClient.setQueryData(meQueryKey, null))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
