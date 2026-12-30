import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { SaveProblem } from './components/SaveProblem'
import { DeckPage } from './pages/DeckPage'
import { Dictation } from './pages/Dictation'
import { Home } from './pages/Home'
import { Study } from './pages/Study'

function Layout() {
  return (
    <>
      <Outlet />
      <SaveProblem />
      {/* The list of decks keeps its place, however the user comes back to it. */}
      <ScrollRestoration getKey={(location) => (location.pathname === '/' ? '/' : location.key)} />
    </>
  )
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/decks/:id', element: <DeckPage /> },
      { path: '/decks/:id/study', element: <Study /> },
      { path: '/dictation', element: <Dictation /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
