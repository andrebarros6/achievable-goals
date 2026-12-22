import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { APP_NAME } from './brand'
import { useModel } from './data/model'
import { useSession } from './data/session'
import { useStore } from './data/store'
import { DEMO } from './data/supabase'
import { Designed, JourneyDay, JourneyHome, Small } from './screens/Journey'
import { Privacy } from './screens/Privacy'
import { AreaPage, AreasPage, GoalPage, PlanPage, Progress, StepPage, YearPage } from './screens/Progress'
import { Settings } from './screens/Settings'
import { Join, SignIn, useWaitingInvite } from './screens/SignIn'
import { Missed, Today } from './screens/Today'
import { EmailLink, ReviewPage, Us } from './screens/Us'
import { Welcome } from './screens/Welcome'
import { SyncNote, Toasts } from './ui/kit'
import { beginFromPreview } from './screens/Welcome'
import { useEffect } from 'react'

function Home() {
  const m = useModel()
  // Someone who chose their pace before making an account goes straight on.
  const chosen = !m.journey && !DEMO && localStorage.getItem('preview') !== null && !!JSON.parse(localStorage.getItem('preview')!)?.name
  useEffect(() => { if (chosen) beginFromPreview(m.today) }, [chosen])
  if (chosen) return null
  if (!m.journey) return <Welcome />
  if (m.live) return <Navigate to="/today" replace />
  return <Navigate to={m.journey.pace === 'small' ? '/small' : '/journey'} replace />
}

function Screens() {
  const user = useSession()
  const { ready } = useStore()
  useWaitingInvite(ready ? user : null)
  if (user === undefined || (user && !ready)) return <main className="page" aria-busy="true"><p className="quiet" style={{ margin: 'auto' }}>{APP_NAME}</p><SyncNote /></main>
  return (
    <Routes>
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/join/:code" element={<Join />} />
      <Route path="/email" element={<EmailLink />} />
      <Route path="/start/:step" element={<Welcome />} />
      {user ? <>
        <Route path="/" element={<Home />} />
        <Route path="/today" element={<Today />} />
        <Route path="/missed/:id" element={<Missed />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/area/:id" element={<AreaPage />} />
        <Route path="/goal/:id" element={<GoalPage />} />
        <Route path="/step/new/:area" element={<StepPage />} />
        <Route path="/step/:id/:grow?" element={<StepPage />} />
        <Route path="/plan/:id" element={<PlanPage />} />
        <Route path="/areas/:id?" element={<AreasPage />} />
        <Route path="/year" element={<YearPage />} />
        <Route path="/us" element={<Us />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/journey" element={<JourneyHome />} />
        <Route path="/journey/:day/:id?" element={<JourneyDay />} />
        <Route path="/designed" element={<Designed />} />
        <Route path="/small/:id?/:part?" element={<Small />} />
      </> : <>
        <Route path="/" element={<Welcome />} />
        <Route path="/signin" element={<SignIn />} />
      </>}
      <Route path="*" element={<Navigate to={user === null ? '/signin' : '/'} replace />} />
    </Routes>
  )
}
export default function App() {
  const Router = import.meta.env.VITE_HASH_ROUTES ? HashRouter : BrowserRouter
  return <Router><Screens /><Toasts /></Router>
}
