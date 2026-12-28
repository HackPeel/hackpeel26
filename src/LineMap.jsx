import { LAST_STATION, MAP_END, crossings, stations, stops } from './line.js'

const place = (i) => ({ insetInlineStart: `${(i / MAP_END) * 100}%` })

export default function LineMap({ current, trackRef }) {
  return (
    <nav className="line-map" aria-label="Sections">
      <div className="line-track" ref={trackRef}>
        {crossings.map((c) => <span key={c.at} className="line-cross" data-route={c.route} style={place(c.at)} />)}
        <div className="line-rail" style={{ width: `${(LAST_STATION / MAP_END) * 100}%` }}>
          <div className="line-ridden" />
        </div>
        <div className="line-bus" style={place(LAST_STATION)} />
        {stations.map((name, i) => !stops.some((s) => s.at === i) && <span key={name} className="line-tick" style={place(i)} />)}
        <ol>
          {stops.map((s, i) => (
            <li key={s.id} style={place(s.at)}>
              <a href={`#${s.id}`} aria-current={i === current ? 'location' : undefined} data-stop={s.id}>
                <span className="line-dot" />
                <span className="line-name">{s.name}</span>
              </a>
            </li>
          ))}
        </ol>
        <div className="line-marker" aria-hidden="true">
          <span className="line-place">{stations[0]}</span>
          <svg className="line-train" viewBox="0 0 44 20" width="44" height="20">
            <path d="M5 1H33Q38 1 40.500 7L43 14V18H1V5Q1 1 5 1Z" fill="#fff" stroke="#0f4a80" strokeWidth="2" />
            <path d="M6 6H12V11H6ZM16 6H22V11H16ZM26 6H36L38 11H26Z" fill="#0f4a80" />
          </svg>
          <svg className="line-coach" viewBox="0 0 44 20" width="44" height="20">
            <path d="M8 1H36Q39 1 39 4V15H5V4Q5 1 8 1Z" fill="#ffb81f" stroke="#0f4a80" strokeWidth="2" />
            <path d="M9 5H16V10H9ZM19 5H26V10H19ZM29 5H37V10H29Z" fill="#0f4a80" />
            <circle cx="13" cy="15.5" r="3" fill="#fff" stroke="#0f4a80" strokeWidth="2" />
            <circle cx="31" cy="15.5" r="3" fill="#fff" stroke="#0f4a80" strokeWidth="2" />
          </svg>
        </div>
      </div>
    </nav>
  )
}
