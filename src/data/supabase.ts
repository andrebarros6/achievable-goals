import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Without these two settings the app runs as a demo: everything stays on this device. */
export const supabase = url && key ? createClient(url, key) : null
export const DEMO = !supabase
/** Built with "npm run build:demo" as a page that lives inside another site, without its own addresses. */
export const EMBEDDED = !!import.meta.env.VITE_EMBEDDED
