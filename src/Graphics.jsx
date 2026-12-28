import { useEffect, useRef } from 'react'

const KEY = 'hackpeel-graphics'

const modes = [
  { id: 'superlite', name: 'Superlite', text: 'A flat 2D city. Best for older devices and slow connections.' },
  { id: 'light', name: 'Light', text: 'The full 3D ride. Adjusts itself to your phone or computer.', pick: true },
  { id: 'ultra', name: 'Ultra', text: 'Realistic water, glass and sunlight. Needs a powerful computer.' },
]

// Storage can be blocked, in private windows for example. The screen then simply shows on every visit.
export function savedGraphics() {
  try {
    const id = localStorage.getItem(KEY)
    return modes.some((m) => m.id === id) ? id : null
  } catch {
    return null
  }
}
function save(id) {
  try {
    localStorage.setItem(KEY, id)
  } catch { /* Not remembered */ }
}

// The first thing a visitor sees. The city only starts loading once they pick.
export default function Graphics({ onPick }) {
  const dialog = useRef(null)
  const suggested = useRef(null)
  useEffect(() => {
    const box = dialog.current
    if (!box.open) box.showModal()
    suggested.current.focus()
  }, [])
  const pick = (id) => {
    save(id)
    onPick(id)
  }

  return (
    // Escape keeps the last choice, or takes the recommended one.
    <dialog ref={dialog} className="graphics" aria-labelledby="graphics-title" onClose={() => onPick(savedGraphics() ?? 'light')}>
      <h2 id="graphics-title">Choose your graphics</h2>
      <ul>
        {modes.map((m) => (
          <li key={m.id}>
            <button type="button" ref={m.pick ? suggested : undefined} onClick={() => pick(m.id)}>
              <img src={`/graphics/${m.id}.webp`} alt="" width="640" height="400" />
              <span className="mode">
                <strong>{m.name}</strong>
                {m.pick && <em>Recommended</em>}
                <span>{m.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p>You can change this later at the bottom of the page.</p>
    </dialog>
  )
}
