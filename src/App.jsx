import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import LineMap from './LineMap.jsx'
import Photo from './Photo.jsx'
import Ride from './Ride.jsx'
import { event, faqs, lastEventSponsors, links, photos, ticketFacts } from './content.js'
import { stationAt, stations } from './line.js'

const calm = matchMedia('(prefers-reduced-motion: reduce)')
const watchCalm = (f) => {
  calm.addEventListener('change', f)
  return () => calm.removeEventListener('change', f)
}

function Stop({ id, name, className = '', children }) {
  return (
    <section className={`stop ${className}`} id={id} aria-labelledby={`${id}-title`}>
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
  const move = useCallback((p) => {
    if (marker.current) marker.current.style.transform = `translateX(${(stationAt(p) / (stations.length - 1)) * 100}%)`
  }, [])

  return (
    <>
      <a className="skip" href="#cooksville">Skip to content</a>
      <Ride paused={paused} still={still} onMove={move} onStop={setCurrent} />

      <main>
        <section className="stop hero" id="port-credit" aria-labelledby="port-credit-title">
          <h1 id="port-credit-title">hack::peel</h1>
          <p className="lede">
            Peel’s high school hackathon is back this May. Scroll to ride up Hurontario and see what’s ahead.
          </p>
          <div className="ticket">
            <p className="ticket-date">
              <span>{event.day}</span>
              <strong>{event.date}</strong>
              <span>{event.year}</span>
            </p>
            <dl>
              {ticketFacts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <a className="button" href={links.discord}>Join the Discord</a>
        </section>

        <Stop id="cooksville" name="Cooksville">
          <h2 id="cooksville-title">Make your first project, or your fiftieth</h2>
          <p>
            hack::peel gives high school students in Peel a safe, supportive space to experiment
            with software and hardware, build teams and ship projects.
          </p>
          <Photo photo={photos.building} ratio="3 / 2" />
          <p>
            Students at The Woodlands Secondary School started it in 2022. Today it’s run by
            FRC Team 4308, Absolute Robotics.
          </p>
        </Stop>

        <Stop id="city-centre" name="Mississauga City Centre" className="wide">
          <h2 id="city-centre-title">120 students came to our last event</h2>
          <p>
            They came from all over Peel Region to The Woodlands Secondary School on
            December 12 and 13, 2026, for two days of building, workshops and a project fair.
          </p>
          <Photo photo={photos.crowd} ratio="16 / 9" />
          <div className="board">
            <h3>Sponsors who got us there</h3>
            <ul>
              {lastEventSponsors.map((name) => <li key={name}>{name}</li>)}
            </ul>
          </div>
        </Stop>

        <Stop id="courtneypark" name="Courtneypark">
          <h2 id="courtneypark-title">Before you board</h2>
          <div className="faqs">
            {faqs.map(({ q, a }) => (
              <details key={q} name="faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </Stop>

        <Stop id="brampton-gateway" name="Brampton Gateway">
          <h2 id="brampton-gateway-title">The line ends here. Your project starts May 2.</h2>
          <p>Join the Discord to hear when registration opens and to meet other hackers.</p>
          <a className="button" href={links.discord}>Join the Discord</a>
          <h3>Want to help run it?</h3>
          <p>
            We’re looking for sponsors, mentors and volunteers. Write to{' '}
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
        </Stop>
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
