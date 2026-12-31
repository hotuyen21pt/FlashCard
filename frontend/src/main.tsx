import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { BadgeNews } from './components/BadgeNews'
import { OpeningBook } from './components/OpeningBook'
import { PetCat } from './components/PetCat'
import { SaveProblem } from './components/SaveProblem'
import { useAccount } from './lib/account'
import { keepReminders } from './lib/push'
import { DeckPage } from './pages/DeckPage'
import { Dictation } from './pages/Dictation'
import { Home } from './pages/Home'
import { Journey } from './pages/Journey'
import { Login } from './pages/Login'
import { Study } from './pages/Study'

function Layout() {
  const account = useAccount()
  useEffect(() => {
    if (account) keepReminders().catch(() => {})
  }, [account])
  if (!account) return <Login />
  return (
    <>
      <Outlet />
      <PetCat />
      <OpeningBook />
      <SaveProblem />
      <BadgeNews />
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
      { path: '/journey', element: <Journey /> },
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
