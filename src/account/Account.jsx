import { useCallback, useEffect, useState } from 'react'
import { links } from '../content.js'
import { call, supabase } from './api.js'
import Dashboard from './Dashboard.jsx'
import RegistrationForm from './RegistrationForm.jsx'
import SignIn from './SignIn.jsx'

export function Panel({ sign, strong, children }) {
  return (
    <section className={strong ? 'panel strong' : 'panel'}>
      {sign && <h2 className="sign">{sign}</h2>}
      {strong ? children : <div className="panel-body">{children}</div>}
    </section>
  )
}

// Runs an async action, and keeps track of whether it is busy and what went wrong.
export function useAction(action) {
  const [state, setState] = useState({ busy: false, error: '' })
  const run = async (...args) => {
    setState({ busy: true, error: '' })
    try {
      await action(...args)
      setState({ busy: false, error: '' })
    } catch (e) {
      setState({ busy: false, error: e.message })
    }
  }
  return { ...state, run }
}

export const Problem = ({ children }) => <p className="problem" role="alert">{children}</p>

export default function Account() {
  // undefined while checking, null when signed out
  const [user, setUser] = useState(supabase ? undefined : null)
  const [data, setData] = useState(null)
  const id = user?.id

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])

  const load = useAction(useCallback(async () => setData(await call('my_dashboard')), []))
  useEffect(() => {
    setData(null)
    if (id) load.run()
  }, [id])

  const registered = Boolean(data?.registration)
  const ready = Boolean(data)
  const page = registered ? 'Dashboard' : 'Register'
  useEffect(() => {
    if (!ready) return
    document.title = `${page} | hack::peel`
    history.replaceState(null, '', `/${page.toLowerCase()}/`)
    scrollTo(0, 0)
  }, [ready, page])

  let content
  if (!supabase) {
    content = (
      <Panel sign="Register">
        <h1>Registration isn’t open yet</h1>
        <p>We’ll announce it on Discord first.</p>
        <a className="button" href={links.discord}>Join the Discord</a>
      </Panel>
    )
  } else if (user === null) {
    content = <SignIn />
  } else if (load.error) {
    content = (
      <Panel sign="Dashboard">
        <Problem>{load.error}</Problem>
        <button className="button" onClick={() => load.run()}>Try again</button>
      </Panel>
    )
  } else if (!data) {
    content = <p className="loading" role="status">Loading your registration…</p>
  } else if (!registered) {
    content = (
      <Panel sign="Register">
        <h1>Save your seat for May 2</h1>
        <p>It’s free for Peel students in grades 9 to 12. You can change these details later.</p>
        <RegistrationForm email={user.email} onSaved={setData} />
      </Panel>
    )
  } else {
    content = <Dashboard data={data} onChange={setData} />
  }

  return (
    <>
      <header className="topbar">
        <a href="/"><img src="/logo.png" alt="hack::peel home" width="778" height="224" /></a>
        {user && <button className="plain" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button>}
      </header>
      <main className={registered ? 'account wide' : 'account'}>{content}</main>
    </>
  )
}
