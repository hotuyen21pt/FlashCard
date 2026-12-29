import type { Session } from '@supabase/supabase-js'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import './index.css'
import { supabase } from './lib/supabase'
import { DeckPage } from './pages/DeckPage'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { Study } from './pages/Study'

function App() {
  // undefined: not known yet; null: signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null
  if (session === null) return <Login />
  return (
    // The key drops every page's data when another account signs in.
    <BrowserRouter key={session.user.id}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/decks/:id" element={<DeckPage />} />
        <Route path="/decks/:id/study" element={<Study />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
