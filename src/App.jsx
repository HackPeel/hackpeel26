import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import LineMap from './LineMap.jsx'
import Ride from './Ride.jsx'
import { eventFacts, faqs, history, lastEventSponsors, links, perks } from './content.js'
import { stationAt, stations } from './line.js'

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
  const [paused, setPaused] = useState(false)
  const [current, setCurrent] = useState(0)
  const marker = useRef(null)

  // Links such as /#faq load before the sections exist, so jump there once they do.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  }, [])
  const move = useCallback((p) => {
    if (marker.current) marker.current.style.transform = `translateX(${(stationAt(p) / (stations.length - 1)) * 100}%)`
  }, [])

  return (
    <>
      <a className="skip" href="#about">Skip to content</a>
      <Ride paused={paused} still={still} onMove={move} onStop={setCurrent} />

      <main>
        <section className="stop hero" id="event" aria-labelledby="event-title">
          <div className="panel navy">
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
            <a className="button" href={links.discord}>Join the Discord</a>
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
          <h2 id="sponsors-title">Thank you to the sponsors of our last event</h2>
          <ul className="sponsors">
            {lastEventSponsors.map((name) => <li key={name}>{name}</li>)}
          </ul>
          <h3>Sponsor May 2</h3>
          <p>Sponsors help keep hack::peel free for every student. Write to us and we’ll send the details.</p>
          <a className="button" href={`${links.email}?subject=Sponsoring%20hack%3A%3Apeel`}>Email us about sponsoring</a>
        </Stop>

        <section className="stop" id="join" aria-labelledby="join-title">
          <div className="panel navy">
            <p className="sign">Join</p>
            <h2 id="join-title">The line ends here. Your project starts May 2.</h2>
            <p>Join the Discord to hear when registration opens and to meet other hackers.</p>
            <a className="button" href={links.discord}>Join the Discord</a>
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
              </ul>
              <p>
                This page is a tribute to the Hazel McCallion Line, which is still being built.
                We aren’t affiliated with Metrolinx.
              </p>
            </footer>
          </div>
        </section>
      </main>
      <LineMap current={current} markerRef={marker}>
        {!still && (
          <button
            type="button"
            className="pause"
            aria-label={paused ? 'Play scenery' : 'Pause scenery'}
            title={paused ? 'Play scenery' : 'Pause scenery'}
            onClick={() => setPaused(!paused)}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M4.500 2.500V13.500L13.500 8Z' : 'M3.500 2.500H6.500V13.500H3.500ZM9.500 2.500H12.500V13.500H9.500Z'} />
            </svg>
          </button>
        )}
      </LineMap>
    </>
  )
}
