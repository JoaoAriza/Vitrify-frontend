import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { AppLayout } from './layout/AppLayout'
import { ClientFormPage } from './pages/ClientFormPage'
import { ContactPage } from './pages/ContactPage'
import { ClientsPage } from './pages/ClientsPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { QueuePage } from './pages/QueuePage'
import { SettingsPage } from './pages/SettingsPage'
import { ShowcasesPage } from './pages/ShowcasesPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    // Tudo daqui para baixo exige sessão.
    element: <RequireAuth />,
    children: [
      {
        path: '/',
        element: <AppLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'fila', element: <QueuePage /> },
          { path: 'clientes', element: <ClientsPage /> },
          { path: 'clientes/novo', element: <ClientFormPage /> },
          { path: 'clientes/:id', element: <ClientFormPage /> },
          { path: 'clientes/:id/vitrines', element: <ShowcasesPage /> },
          { path: 'clientes/:id/contato', element: <ContactPage /> },
          { path: 'configuracoes', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
