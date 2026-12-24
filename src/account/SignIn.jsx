import { useState } from 'react'
import { Panel, Problem, useAction } from './Account.jsx'
import { checkCode, linkFailed, sendLink } from './api.js'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const send = useAction(async () => {
    await sendLink(email.trim())
    setSent(true)
  })
  const verify = useAction((code) => checkCode(email.trim(), code))

  if (sent) {
    return (
      <Panel sign="Register">
        <h1>Check your email</h1>
        <p role="status">
          We sent a sign-in link to <strong>{email.trim()}</strong>. Open it on any device, or enter the code from the email here.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            verify.run(new FormData(e.target).get('code').replace(/\s/g, ''))
          }}
        >
          <label className="field">
            <span>Code</span>
            <input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" title="The number from the email" />
          </label>
          {verify.error && <Problem>{verify.error}</Problem>}
          <button className="button" disabled={verify.busy}>{verify.busy ? 'Checking…' : 'Sign in'}</button>
        </form>
        <p className="hint">
          Nothing after a few minutes? Look in spam. School inboxes can block outside email, so a personal address may work better.
        </p>
        <button className="link" onClick={() => setSent(false)}>Use a different email or send again</button>
      </Panel>
    )
  }

  return (
    <Panel sign="Register">
      <h1>Start with your email</h1>
      <p>We’ll send you a link to register, or to get back to your dashboard. There’s no password.</p>
      {linkFailed && !send.busy && !send.error && <Problem>That link was already used or has expired. Send a new one.</Problem>}
      <form onSubmit={(e) => { e.preventDefault(); send.run() }}>
        <label className="field">
          <span>Email</span>
          <input type="email" required autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {send.error && <Problem>{send.error}</Problem>}
        <button className="button" disabled={send.busy}>{send.busy ? 'Sending…' : 'Email me a link'}</button>
      </form>
    </Panel>
  )
}
