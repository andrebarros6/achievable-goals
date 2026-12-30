import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { invite, keep, setPreview } from '../data/session'
import { getState, sync } from '../data/store'
import { supabase } from '../data/supabase'
import { LINK_TAGS } from '../lib/source'
import { Field, Page, toast } from '../ui/kit'

export function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const nav = useNavigate()
  const send = async () => {
    setBusy(true); setErr('')
    const { error } = await supabase!.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: location.origin, data: LINK_TAGS } })
    setBusy(false)
    if (error) setErr(error.status === 429 ? 'Too many codes in a short time. Please wait a minute and try again.' : error.status ? 'We couldn’t send a code to that address. Please check it and try again.' : 'No connection. Please try again when you’re online.')
    else setSent(true)
  }
  const verify = async () => {
    setBusy(true); setErr('')
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' })
    setBusy(false)
    if (error) setErr('That code didn’t work. It may have expired. Check the numbers or ask for a new one.')
    else nav('/')
  }
  return (
    <Page title="Sign in" back="/">
      <h1>{sent ? 'Check your email' : 'Your email, no password'}</h1>
      {!sent ? (
        <form className="stack loose" onSubmit={(e) => { e.preventDefault(); void send() }}>
          <p className="soft">We'll send you a 6-digit code. It works for a new account and for signing back in.</p>
          <Field label="Email" type="email" inputMode="email" value={email} set={setEmail} autoFocus />
          {err && <p role="alert" className="s14">{err}</p>}
          <button className="btn" disabled={busy || !/\S+@\S+\.\S+/.test(email)}>{busy ? 'Sending…' : 'Send me a code'}</button>
          <p className="s13 quiet">What you write is private to you. <Link to="/privacy">How we handle your data</Link></p>
        </form>
      ) : (
        <form className="stack loose" onSubmit={(e) => { e.preventDefault(); void verify() }}>
          <p className="soft">We sent a 6-digit code to <b>{email}</b>. If it isn't there in a minute, look in your spam folder.</p>
          <div className="field"><label htmlFor="code">Code</label><input id="code" className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} autoFocus /></div>
          {err && <p role="alert" className="s14">{err}</p>}
          <button className="btn" disabled={busy || code.replace(/\D/g, '').length < 6}>{busy ? 'Checking…' : 'Continue'}</button>
          <div className="row between"><button type="button" className="link" onClick={() => { setSent(false); setCode(''); setErr('') }}>Use another email</button><button type="button" className="link" disabled={busy} onClick={() => void send()}>Send a new code</button></div>
        </form>
      )}
    </Page>
  )
}

const WHY: Record<string, string> = { own_invite: 'This is your own invite link. Send it to your partner.', already_linked: 'One of you is already linked with a partner.', invite_not_found: 'This invite has expired or was already used. Ask your partner for a new link.' }
export function Join() {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const [from, setFrom] = useState<string | null | undefined>(undefined)
  const [err, setErr] = useState('')
  const signedIn = !!getState().me
  useEffect(() => { supabase?.rpc('invite_from', { invite: code }).then(({ data }) => setFrom(data as string | null)) }, [code])
  const join = async () => {
    if (!signedIn) { keep('invite', code); setPreview({ couple: true }); return nav('/start/2') }
    const e = await acceptInvite(code)
    if (e) return setErr(e)
    nav('/')
  }
  return (
    <Page title="Join your partner">
      <h1 style={{ marginTop: 40 }}>{from === undefined ? 'One moment…' : from ? `${from} invited you to design your year together` : 'This invite has expired'}</h1>
      {from ? <>
        <p className="soft">You each keep your own private plan. You only see what you choose to show each other, area by area.</p>
        <p className="soft">First you reflect alone. Then you compare your lifetime goals and pick the ones you share.</p>
        {err && <p role="alert">{err}</p>}
        <button className="btn push" style={{ flex: 'none' }} onClick={() => void join()}>{signedIn ? 'Join' : 'Show me how it works'}</button>
        {!signedIn && <Link to="/signin" className="btn alt" style={{ flex: 'none' }} onClick={() => keep('invite', code)}>I already have an account</Link>}
      </> : from === null && <><p className="soft">{WHY.invite_not_found}</p><Link className="btn" style={{ flex: 'none' }} to="/">Go to the start</Link></>}
    </Page>
  )
}
export async function acceptInvite(code: string): Promise<string | null> {
  const { error } = await supabase!.rpc('accept_invite', { invite: code })
  keep('invite', null)
  if (error) return WHY[Object.keys(WHY).find((k) => error.message.includes(k)) ?? ''] ?? 'That didn’t work. Please try the link again.'
  await sync()
  toast('You’re linked with your partner.')
  return null
}
/** An invite opened before signing in is accepted right after. */
export function useWaitingInvite(user: string | null | undefined) {
  useEffect(() => {
    const code = invite()
    if (user && code && supabase) void acceptInvite(code).then((e) => e && toast(e))
  }, [user])
}
