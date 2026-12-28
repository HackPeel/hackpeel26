import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Graphics, { savedGraphics } from './Graphics.jsx'
import LineMap from './LineMap.jsx'
import Ride from './Ride.jsx'
import { eventFacts, faqs, history, links, perks, sponsors } from './content.js'
import { LAST_STATION, MAP_END, TRANSFER, stationAt, stations, tripAt } from './line.js'

const calm = matchMedia('(prefers-reduced-motion: reduce)')
const watchCalm = (f) => {
  calm.addEventListener('change', f)
  return () => calm.removeEventListener('change', f)
}

function Stop({ id, name, children }) {
  return (
    <section className="stop" id={id} aria-labelledby={`${id}-title`}>
      <div className="panel">
        <p className="sign">{name}</p>
        <div className="panel-body">{children}</div>
      </div>
    </section>
  )
}

export default function App() {
  const still = useSyncExternalStore(watchCalm, () => calm.matches)
  const [current, setCurrent] = useState(0)
  const [graphics, setGraphics] = useState(savedGraphics)
  const track = useRef(null)

  // Links such as /#faq load before the sections exist, so jump there once they do.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  }, [])
  const move = useCallback((p) => {
    if (!track.current) return
    const at = stationAt(p)
    const bus = p > TRANSFER && tripAt(p - TRANSFER).on === 1
    const place = bus ? 'The Woodlands' : stations[Math.min(Math.round(at), LAST_STATION)]
    const { style, dataset } = track.current
    style.setProperty('--at', at / MAP_END)
    style.setProperty('--ridden', Math.min(at / LAST_STATION, 1))
    dataset.bus = bus
    dataset.flip = at / MAP_END > 0.55
    const label = track.current.querySelector('.line-place')
    if (label.textContent !== place) label.textContent = place
  }, [])

  return (
    <>
      <a className="skip" href="#about">Skip to content</a>
      {!graphics && <Graphics onPick={setGraphics} />}
      <Ride key={graphics} graphics={graphics} still={still} onMove={move} onStop={setCurrent} />
      <LineMap current={current} trackRef={track} />

      <main>
        <section className="stop hero" id="event" aria-labelledby="event-title">
          <div className="panel strong">
            <h1 id="event-title">
              <img src="/logo.png" alt="hack::peel" width="778" height="224" />
            </h1>
            <p className="date">Sunday, May 2, 2027</p>
            <p className="lede">
              Peel’s high school hackathon is back. Scroll to ride up Hurontario and see what’s ahead.
            </p>
            <dl className="facts">
              {eventFacts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="actions">
              <a className="button" href={links.register}>Register</a>
              <a className="button quiet" href={links.discord}>Join the Discord</a>
            </div>
          </div>
        </section>

        <Stop id="about" name="About">
          <h2 id="about-title">Make your first project, or your fiftieth</h2>
          <p>
            hack::peel gives high school students in Peel a safe, supportive space to experiment
            with software and hardware, build teams and ship projects.
          </p>
          <ul className="perks">
            {perks.map((p) => (
              <li key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </li>
            ))}
          </ul>
        </Stop>

        <Stop id="history" name="History">
          <h2 id="history-title"><span className="big">120</span> students came to our last event</h2>
          <ol className="timeline">
            {history.map((h) => (
              <li key={h.when}>
                <h3>{h.when}</h3>
                <p>{h.what}</p>
              </li>
            ))}
          </ol>
        </Stop>

        <Stop id="faq" name="FAQ">
          <h2 id="faq-title">Before you board</h2>
          <div className="faqs">
            {faqs.map(({ q, a }) => (
              <details key={q} name="faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </Stop>

        <Stop id="sponsors" name="Sponsors">
          <h2 id="sponsors-title">Thank you to our sponsors</h2>
          <p>They help keep May 2 free for every student. They backed our last event too, in December 2026.</p>
          {sponsors.map(({ tier, dark, members }) => (
            <div key={tier} className="tier" data-tier={tier.toLowerCase()} data-dark={dark}>
              <h3>{tier}</h3>
              <ul>
                {members.map(({ name, logo }) => (
                  <li key={name}>
                    <span className="logo">{logo ? <img src={logo} alt="" /> : <b aria-hidden="true">{name}</b>}</span>
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <h3>Want to join them?</h3>
          <p>Write to us and we’ll send the details.</p>
          <a className="button" href={`${links.email}?subject=Sponsoring%20hack%3A%3Apeel`}>Email us about sponsoring</a>
        </Stop>

        <section className="stop" id="join" aria-labelledby="join-title">
          <div className="panel strong">
            <p className="sign">Join</p>
            <h2 id="join-title">This is your stop. Your project starts May 2.</h2>
            <p>Register for free, then join the Discord to meet other hackers and hear event news.</p>
            <div className="actions">
              <a className="button" href={links.register}>Register</a>
              <a className="button quiet" href={links.discord}>Join the Discord</a>
            </div>
            <h3>Want to help run it?</h3>
            <p>
              We’re looking for mentors and volunteers. Write to{' '}
              <a href={links.email}>hello@hackpeel.ca</a>.
            </p>
            <footer>
              <ul>
                <li><a href={links.instagram}>Instagram</a></li>
                <li><a href={links.devpost}>Devpost</a></li>
                <li><a href={links.linktree}>Linktree</a></li>
                <li><a href={links.conduct}>Code of conduct</a></li>
                <li><a href={links.privacy}>Privacy</a></li>
                <li><button type="button" onClick={() => setGraphics(null)}>Change graphics</button></li>
              </ul>
              <p>
                This page is a tribute to the Hazel McCallion Line, which is still being built.
                We aren’t affiliated with Metrolinx.
              </p>
            </footer>
          </div>
        </section>
      </main>
    </>
  )
}
