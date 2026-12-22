import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { AppLayout } from './layout/AppLayout'
import { AnswersPage } from './pages/AnswersPage'
import { ClientFormPage } from './pages/ClientFormPage'
import { ContactPage } from './pages/ContactPage'
import { ClientsPage } from './pages/ClientsPage'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { QueuePage } from './pages/QueuePage'
import { SearchesPage } from './pages/SearchesPage'
import { SearchLoadingPage } from './pages/SearchLoadingPage'
import { SearchResultsPage } from './pages/SearchResultsPage'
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
          { path: 'respostas', element: <AnswersPage /> },
          { path: 'buscas', element: <SearchesPage /> },
          { path: 'buscas/carregando', element: <SearchLoadingPage /> },
          { path: 'buscas/:id', element: <SearchResultsPage /> },
          { path: 'clientes', element: <ClientsPage /> },
          { path: 'clientes/novo', element: <ClientFormPage /> },
          { path: 'clientes/:id', element: <ClientFormPage /> },
          { path: 'clientes/:id/vitrines', element: <ShowcasesPage /> },
          { path: 'clientes/:id/contato', element: <ContactPage /> },
          { path: 'clientes/:id/historico', element: <HistoryPage /> },
          // Recharts só baixa quando a tela de relatórios abre.
          { path: 'relatorios', lazy: () => import('./pages/ReportsPage').then((m) => ({ Component: m.ReportsPage })) },
          { path: 'configuracoes', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
