import { useState } from 'react'

export default function Sticker({ front, back }) {
  const [peeled, setPeeled] = useState(false)

  return (
    <button
      type="button"
      className="sticker"
      aria-expanded={peeled}
      onClick={() => setPeeled(!peeled)}
    >
      <span className="sticker-back" aria-hidden={!peeled}>{back}</span>
      <span className="sticker-front">
        <span>{front}</span>
      </span>
      <span className="sticker-flap" aria-hidden="true" />
    </button>
  )
}
