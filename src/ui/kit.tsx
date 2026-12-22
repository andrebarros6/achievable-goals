// Small shared pieces.
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useModel } from '../data/model'
import { useStore } from '../data/store'

export const Icon = ({ d, size = 20, width = 2 }: { d: string; size?: number; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d={d} /></svg>
)
export const I = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12l5 5 9-10',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
  today: 'M12 3a9 9 0 100 18 9 9 0 000-18M8 12l3 3 5-6', bars: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  us: 'M8 6a3 3 0 100 6 3 3 0 000-6M16 6a3 3 0 100 6 3 3 0 000-6M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
}

export function Page({ children, nav, wide, back, title }: { children: ReactNode; nav?: boolean; wide?: boolean; back?: string | { to: string; label: string }; title: string }) {
  useEffect(() => { document.title = title; window.scrollTo(0, 0) }, [title])
  const b = typeof back === 'string' ? { to: back, label: 'Back' } : back
  return (
    <>
      <main className={`page ${nav ? 'nav-room' : ''} ${wide ? 'wide' : ''}`}>
        {b && <Link to={b.to} className="link" style={{ margin: '-8px 0' }}><Icon d={I.back} />{b.label}</Link>}
        {children}
      </main>
      {nav && <Nav />}
    </>
  )
}
function Nav() {
  const m = useModel()
  return (
    <nav className="bar" aria-label="Main">
      <NavLink to="/today"><Icon d={I.today} size={22} />Today</NavLink>
      <NavLink to="/progress"><Icon d={I.bars} size={22} />Progress</NavLink>
      {m.coupleMode && <NavLink to="/us"><Icon d={I.us} size={22} />Us</NavLink>}
      <NavLink to="/settings"><Icon d={I.gear} size={22} />Settings</NavLink>
    </nav>
  )
}

export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={onClick}>{children}</button>
)
export function Seg<T extends string>({ value, set, options, label }: { value: T; set: (v: T) => void; options: [T, string][]; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => set(v)}>{t}</button>)}</div>
}
export function Field({ label, value, set, rows, hint, ...rest }: { label: string; value: string; set: (v: string) => void; rows?: number; hint?: string; placeholder?: string; maxLength?: number; inputMode?: 'decimal' | 'text' | 'email' | 'numeric'; type?: string; autoFocus?: boolean; onBlur?: () => void; min?: string }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="s13 quiet" id={id + 'h'} style={{ marginTop: -4 }}>{hint}</span>}
      {rows ? <textarea id={id} rows={rows} value={value} aria-describedby={hint && id + 'h'} onChange={(e) => set(e.target.value)} {...{ maxLength: 4000, ...rest, type: undefined, inputMode: undefined, min: undefined }} />
        : <input id={id} value={value} aria-describedby={hint && id + 'h'} onChange={(e) => set(e.target.value)} {...{ maxLength: 300, ...rest }} />}
    </div>
  )
}
export function Example({ children, use }: { children: ReactNode; use?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the example' : 'Show an example'}</button>
      {open && <div className="ex"><div><b>Example:</b> {children}</div>{use && <button type="button" className="mini" style={{ alignSelf: 'flex-start' }} onClick={() => { use(); setOpen(false) }}>Start from this example</button>}</div>}
    </>
  )
}
/** Keeps an unfinished form on this device, so leaving a screen loses nothing. */
export function useDraft<T extends object>(key: string, initial: T): [T, (p: Partial<T>) => void, () => void] {
  const k = 'draft:' + key
  const [v, setV] = useState<T>(() => { try { return { ...initial, ...JSON.parse(localStorage.getItem(k) ?? '{}') } } catch { return initial } })
  return [v, (p) => setV((old) => {
    const next = { ...old, ...p }
    try { localStorage.setItem(k, JSON.stringify(next)) } catch { /* storage is full or blocked */ }
    return next
  }), () => { try { localStorage.removeItem(k) } catch { /* same */ } }]
}
export const useGo = () => { const n = useNavigate(); return (to: string) => n(to) }

let show: (t: string) => void = () => {}
export const toast = (t: string) => show(t)
export function Toasts() {
  const [t, setT] = useState({ text: '', n: 0 })
  useEffect(() => { show = (text) => setT((o) => ({ text, n: o.n + 1 })) }, [])
  useEffect(() => { if (!t.text) return; const x = setTimeout(() => setT((o) => ({ ...o, text: '' })), 4500); return () => clearTimeout(x) }, [t])
  return <div role="status" aria-live="polite">{t.text && <div className="toast">{t.text}</div>}</div>
}
export function SyncNote() {
  const s = useStore()
  if (s.sync === 'offline') return <p className="s13 quiet" role="status">You're offline. {s.waiting ? 'Your changes are saved on this device and will sync later.' : 'You can keep checking in.'}</p>
  if (s.sync === 'problem') return <p className="s13 quiet" role="status">One change couldn't be saved, so we loaded the latest version. Please check it.</p>
  return null
}
