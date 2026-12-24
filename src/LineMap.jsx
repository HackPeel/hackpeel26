import { stations, stops } from './line.js'

const place = (i) => ({ insetInlineStart: `${(i / (stations.length - 1)) * 100}%` })

export default function LineMap({ current, markerRef, children }) {
  const next = stops[current + 1]
  return (
    <nav className="line-map" aria-label="Sections">
      <p className="line-status" aria-hidden="true">
        <strong>{stops[current].name}</strong>
        <span>{next ? `Next: ${next.name}` : 'End of the line'}</span>
      </p>
      <div className="line-track">
        <div className="line-rail" />
        {stations.map((name, i) => <span key={name} className="line-tick" style={place(i)} />)}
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
        <div className="line-marker" ref={markerRef} aria-hidden="true">
          <svg viewBox="0 0 44 20" width="44" height="20">
            <path d="M5 1H33Q38 1 40.500 7L43 14V18H1V5Q1 1 5 1Z" fill="#fff" stroke="#0b1f3a" strokeWidth="2" />
            <path d="M6 6H12V11H6ZM16 6H22V11H16ZM26 6H36L38 11H26Z" fill="#0b1f3a" />
          </svg>
        </div>
      </div>
      {children}
    </nav>
  )
}
