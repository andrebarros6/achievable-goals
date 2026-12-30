// Sends the emails that are due. The database decides who gets what (claim_emails); this only writes and sends them.
// Secrets: CRON_SECRET, RESEND_API_KEY, EMAIL_FROM ("Name <hello@example.com>"), APP_URL, APP_NAME.
import { type Due, render } from './template.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const BATCH = 100 // Resend's limit for one batch call

function serviceKey() {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k as string } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY')
}
async function rpc(fn: string, body: unknown) {
  const key = serviceKey()
  // New secret keys go in "apikey" only; older service keys are tokens and also need Authorization.
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: key }
  if (key.startsWith('ey')) headers.Authorization = `Bearer ${key}`
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b)
  let d = x.length ^ y.length
  for (let i = 0; i < x.length; i++) d |= x[i] ^ (y[i % (y.length || 1)] ?? 0)
  return d === 0
}

Deno.serve(async (req) => {
  if (!env('CRON_SECRET') || !same(req.headers.get('x-cron-secret') ?? '', env('CRON_SECRET'))) return new Response('Not allowed', { status: 401 })
  for (const k of ['RESEND_API_KEY', 'EMAIL_FROM', 'APP_URL']) if (!env(k)) return new Response(`Missing ${k}`, { status: 500 })
  const app = env('APP_NAME') || 'NorthStep', url = env('APP_URL').replace(/\/$/, '')
  const due = (await rpc('claim_emails', { max_rows: BATCH })) as Due[]
  if (!due.length) return Response.json({ sent: 0 })
  const mails = due.map((d) => ({ from: env('EMAIL_FROM'), to: [d.email], ...render(d, app, url), headers: { 'List-Unsubscribe': `<${url}/email?do=stop&t=${d.token}>` } }))
  let problem = ''
  try {
    const r = await fetch(`${env('RESEND_URL') || 'https://api.resend.com'}/emails/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('RESEND_API_KEY')}` },
      body: JSON.stringify(mails),
    })
    if (!r.ok) problem = `${r.status} ${await r.text()}`
  } catch (e) { problem = String(e) }
  if (problem) {
    // Nothing went out, so let the next run try again while the time window is still open.
    await Promise.all(due.map((d) => rpc('release_email', { who: d.user_id, what: d.kind, day: d.local_date })))
    console.error('Sending failed', problem)
    return Response.json({ sent: 0, failed: due.length }, { status: 502 })
  }
  return Response.json({ sent: due.length })
})
