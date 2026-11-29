import { lazy, type ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { LandingPage } from '../pages/LandingPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { AppShell } from './AppShell'

// data pages load on demand so the landing page stays light
function page(load: () => Promise<ComponentType>) {
  const Page = lazy(() => load().then((component) => ({ default: component })))
  return <Page />
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/dashboard', element: page(() => import('../pages/DashboardPage').then((m) => m.DashboardPage)) },
      { path: '/assistant', element: page(() => import('../pages/AssistantPage').then((m) => m.AssistantPage)) },
      { path: '/planner', element: page(() => import('../pages/PlannerPage').then((m) => m.PlannerPage)) },
      { path: '/forecast', element: page(() => import('../pages/ForecastPage').then((m) => m.ForecastPage)) },
      { path: '/explorer', element: page(() => import('../pages/ExplorerPage').then((m) => m.ExplorerPage)) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
