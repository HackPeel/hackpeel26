import { useEffect, useRef, useState } from 'react'
import Skyline from './Skyline.jsx'
import { installGlide } from './glide.js'
import { TRANSFER, TRIP_SECONDS, stops } from './line.js'

// Extra time for the panels to leave and enter the screen at either end
const BUS_TRIP = TRIP_SECONDS * 1140

const clamp = (n) => Math.min(Math.max(n, 0), 1)

// The train waits while a section is being read and moves through the gap that follows it.
function readProgress(sections) {
  const vh = innerHeight
  for (let i = 0; i < sections.length - 1; i++) {
    const leave = sections[i].getBoundingClientRect().bottom - vh * 0.6
    const arrive = sections[i + 1].getBoundingClientRect().top - vh * 0.4
    if (leave > 0) return i
    if (arrive > 0) return i + clamp(-leave / (arrive - leave))
  }
  return sections.length - 1
}

export default function Ride({ still, onMove, onStop }) {
  const canvasRef = useRef(null)
  const options = useRef({})
  options.current = { still, onMove, onStop }
  const [ready, setReady] = useState(false)
  const [stop, setStop] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const sections = stops.map((s) => document.getElementById(s.id))
    let ride = null
    let dead = false
    let frame = 0
    let last = performance.now()
    let p = readProgress(sections)
    let seen = p
    let drawn = -1
    let current = -1

    const resize = () => {
      ride?.resize(canvas.clientWidth, canvas.clientHeight)
      drawn = -1
    }
    const point = (e) => {
      if (e.pointerType === 'mouse') ride?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    }
    const lost = (e) => {
      e.preventDefault()
      ride = null
      setReady(false)
    }

    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const { still, onMove, onStop } = options.current
      const target = readProgress(sections)
      // A jump past several stops cuts there with a fade instead of racing through the city.
      const cut = !still && Math.abs(target - seen) > 0.9
      seen = target
      if (still) p = Math.round(target)
      else if (cut) p = target
      else {
        p += (target - p) * (1 - Math.exp(-dt * 5))
        if (Math.abs(target - p) < 0.0004) p = target
      }
      onMove(p)
      const nearest = Math.round(p)
      if (nearest !== current) {
        current = nearest
        setStop(nearest)
        onStop(nearest)
        if ((still || cut) && ride) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' })
      }
      if (!ride) return
      if (still && p === drawn) return
      if (!still) ride.advance(dt)
      ride.render(p)
      drawn = p
    }

    const removeGlide = installGlide(sections, () => options.current.still, { [TRANSFER]: BUS_TRIP })

    frame = requestAnimationFrame(loop)
    addEventListener('resize', resize)
    addEventListener('pointermove', point, { passive: true })
    canvas.addEventListener('webglcontextlost', lost)

    // Signs in the scene are drawn with these fonts, so they must load first.
    const fonts = ['700 40px "Space Grotesk Variable"', '40px "Dela Gothic One"', '900 40px "Doto Variable"'].map((f) => document.fonts.load(f))
    Promise.all([import('./scene/ride.js'), ...fonts])
      .then(([{ createRide }]) => {
        if (dead) return
        ride = createRide(canvas)
        ride.advance(0)
        resize()
        ride.render(p)
        setReady(true)
      })
      .catch((error) => console.warn('3D scene unavailable, showing the 2D skyline.', error))

    return () => {
      dead = true
      cancelAnimationFrame(frame)
      removeGlide()
      removeEventListener('resize', resize)
      removeEventListener('pointermove', point)
      canvas.removeEventListener('webglcontextlost', lost)
      ride?.dispose()
    }
  }, [])

  return (
    <div className="ride" aria-hidden="true">
      <Skyline stop={stop} />
      <canvas ref={canvasRef} data-ready={ready} />
    </div>
  )
}
