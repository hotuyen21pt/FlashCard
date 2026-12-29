import { createClient } from '@supabase/supabase-js'

// The publishable key is meant for the browser. Data goes through the API.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
)
