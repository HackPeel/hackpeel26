import { useEffect, useRef, useState } from 'react'
import Skyline from './Skyline.jsx'
import { installGlide } from './glide.js'
import { TRANSFER, TRIP_SECONDS, stops } from './line.js'

const clamp = (n) => Math.min(Math.max(n, 0), 1)

// The scroll positions between which the ride moves from section i to the next.
// Trains set off while the panel is still leaving. The bus trip plays between panels, on a clear screen.
function span(sections, i) {
  const [leave, arrive] = i === TRANSFER ? [0.1, 0.97] : [0.6, 0.4]
  return [
    sections[i].getBoundingClientRect().bottom + scrollY - innerHeight * leave,
    sections[i + 1].getBoundingClientRect().top + scrollY - innerHeight * arrive,
  ]
}

function readProgress(sections) {
  for (let i = 0; i < sections.length - 1; i++) {
    const [start, end] = span(sections, i)
    if (scrollY < end) return i + clamp((scrollY - start) / (end - start))
  }
  return sections.length - 1
}

// graphics: 'superlite' keeps the 2D version, 'light' and 'ultra' load the city. Null until one is picked.
export default function Ride({ graphics, still, onMove, onStop }) {
  const canvasRef = useRef(null)
  const options = useRef({})
  options.current = { still, onMove, onStop }
  const [ready, setReady] = useState(false)
  const [stop, setStop] = useState(0)

  useEffect(() => {
    // The page holds still behind the choice of graphics.
    if (!graphics) return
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
      canvas.dataset.lost = true
      ride = null
      setReady(false)
    }

    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      const gap = (now - last) / 1000
      const dt = Math.min(gap, 0.1)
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
      if (!still) ride.advance(dt, gap > 0.4)
      ride.render(p)
      drawn = p
    }

    const removeGlide = installGlide(sections, () => options.current.still, {
      [TRANSFER]: { ms: TRIP_SECONDS * 1000, span: () => span(sections, TRANSFER) },
    })

    frame = requestAnimationFrame(loop)
    addEventListener('resize', resize)
    addEventListener('pointermove', point, { passive: true })
    canvas.addEventListener('webglcontextlost', lost)

    // Signs in the scene are drawn with these fonts, so they must load first.
    const fonts = ['700 40px "Space Grotesk Variable"', '40px "Dela Gothic One"', '900 40px "Doto Variable"'].map((f) => document.fonts.load(f))
    if (graphics !== 'superlite') Promise.all([import('./scene/ride.js'), ...fonts])
      .then(async ([{ createRide }]) => {
        if (dead) return
        const next = createRide(canvas, { ultra: graphics === 'ultra' })
        next.resize(canvas.clientWidth, canvas.clientHeight)
        next.advance(0)
        await next.warm()
        if (dead || canvas.dataset.lost) return next.dispose()
        await next.tune()
        if (dead || canvas.dataset.lost) return next.dispose()
        ride = next
        resize()
        last = performance.now()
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
  }, [graphics])

  return (
    <div className="ride" aria-hidden="true">
      <Skyline stop={stop} />
      <canvas ref={canvasRef} data-ready={ready} />
    </div>
  )
}
