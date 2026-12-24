import { useRef, useState } from 'react'
import { links } from '../content.js'
import { Panel, Problem, useAction } from './Account.jsx'
import { call } from './api.js'
import RegistrationForm from './RegistrationForm.jsx'

const statuses = {
  registered: ['Registered', 'We have your details. This page will show when your spot is confirmed.'],
  confirmed: ['Confirmed', 'You have a spot. See you on May 2.'],
  waitlisted: ['Waitlisted', 'We’re full for now. This page will change if a spot opens.'],
}
const experience = { first: 'None yet', some: '1 or 2', many: '3 or more' }

export default function Dashboard({ data, onChange }) {
  const { registration: me, team } = data
  const [status, note] = statuses[me.status]
  return (
    <>
      <section className="panel strong pass">
        <p className="status">{status}</p>
        <h1>{me.name}</h1>
        <p>{note}</p>
        <dl className="facts">
          <div><dt>Date</dt><dd>Sunday, May 2, 2027</dd></div>
          <div><dt>Venue and hours</dt><dd>Coming soon</dd></div>
          <div><dt>Bring</dt><dd>Laptop, charger and student ID</dd></div>
        </dl>
        <a className="button" href={links.discord}>Join the Discord</a>
      </section>
      <Team team={team} onChange={onChange} />
      <Details me={me} onChange={onChange} />
    </>
  )
}

function Team({ team, onChange }) {
  const change = useAction(async (name, args) => onChange(await call(name, args)))
  const [copied, setCopied] = useState(false)
  if (team) {
    const spots = 4 - team.members.length
    const code = `${team.code.slice(0, 4)}-${team.code.slice(4)}`
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(code)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        // Without clipboard access, the code can still be selected by hand.
      }
    }
    return (
      <Panel sign="Your team">
        <h3 className="team-name">{team.name}</h3>
        <ul className="members">
          {team.members.map((m, i) => <li key={i}>{m.name}{m.you && ' (you)'}</li>)}
        </ul>
        {spots > 0 ? (
          <div className="code">
            <p>Share this code to fill {spots === 1 ? 'your last spot' : `${spots} more spots`}.</p>
            <div className="actions">
              <strong>{code}</strong>
              <button className="button quiet" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>
            </div>
          </div>
        ) : <p>Your team is full.</p>}
        {change.error && <Problem>{change.error}</Problem>}
        <button className="link" disabled={change.busy} onClick={() => change.run('leave_team')}>Leave team</button>
      </Panel>
    )
  }
  const submit = (name, field) => (e) => {
    e.preventDefault()
    change.run(name, { [field]: new FormData(e.target).get(field) })
  }
  return (
    <Panel sign="Your team">
      <p>Teams have up to 4 people. You can also come solo and find a team at the event.</p>
      <form onSubmit={submit('join_team', 'team_code')}>
        <label className="field">
          <span>Team code from a friend</span>
          <input name="team_code" required maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck="false" placeholder="3F9A-21BC" />
        </label>
        <button className="button quiet" disabled={change.busy}>Join team</button>
      </form>
      <form onSubmit={submit('create_team', 'team_name')}>
        <label className="field">
          <span>Name for a new team</span>
          <input name="team_name" required maxLength={40} autoComplete="off" />
        </label>
        <button className="button quiet" disabled={change.busy}>Create team</button>
      </form>
      {change.error && <Problem>{change.error}</Problem>}
    </Panel>
  )
}

function Details({ me, onChange }) {
  const [editing, setEditing] = useState(false)
  const dialog = useRef(null)
  const cancel = useAction(async () => onChange(await call('cancel_registration')))
  const openCancel = () => {
    dialog.current.showModal()
    // Start on the safe choice.
    dialog.current.querySelector('.quiet').focus()
  }
  if (editing) {
    return (
      <Panel sign="Your details">
        <RegistrationForm
          email={me.email} saved={me} onCancel={() => setEditing(false)}
          onSaved={(next) => { onChange(next); setEditing(false) }}
        />
      </Panel>
    )
  }
  return (
    <Panel sign="Your details">
      <dl className="facts">
        <div><dt>Email</dt><dd>{me.email}</dd></div>
        <div><dt>School</dt><dd>{me.school}</dd></div>
        <div><dt>Grade</dt><dd>{me.grade}</dd></div>
        <div><dt>Hackathons before</dt><dd>{experience[me.experience]}</dd></div>
        <div><dt>Shirt size</dt><dd>{me.shirt}</dd></div>
        <div><dt>Dietary needs</dt><dd>{me.dietary || 'None'}</dd></div>
        <div><dt>Emergency contact</dt><dd>{me.contact_name}<br />{me.contact_phone}</dd></div>
      </dl>
      <div className="actions">
        <button className="button quiet" onClick={() => setEditing(true)}>Edit details</button>
        <button className="link" onClick={openCancel}>Cancel registration</button>
      </div>
      <dialog ref={dialog} aria-labelledby="cancel-title">
        <h2 id="cancel-title">Cancel your registration?</h2>
        <p>This gives up your spot, removes you from your team and deletes your details. You can register again, but your place isn’t held.</p>
        {cancel.error && <Problem>{cancel.error}</Problem>}
        <div className="actions">
          <button className="button danger" disabled={cancel.busy} onClick={() => cancel.run()}>Cancel registration</button>
          <button className="button quiet" onClick={() => dialog.current.close()}>Keep my spot</button>
        </div>
      </dialog>
    </Panel>
  )
}
