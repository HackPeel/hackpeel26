// A push past the edge of a section glides exactly to the neighbouring one. A nudge springs back.
// Sections taller than the screen still scroll normally until their edge.
const DURATION = 1400
// Another push part-way through a long glide finishes it in this time.
const HURRY = 5000
const SLACK = 2
// How far past an edge the page can be pulled and still return, as a share of the screen.
// One mouse wheel notch stays within it. Two quick ones, or a real swipe, go on to the next section.
const give = () => Math.min(Math.max(innerHeight * 0.22, 140), 240)
const SPRING = 750
// Time for a panel to leave or enter around a long trip
const PANEL = 1000

// Soft at both ends
const glideBack = (t) => t * t * t * (t * (6 * t - 15) + 10)
// Quick to leave, soft to land
const ease = (t) => (1 - (1 - t) ** 3 + t * t * (3 - 2 * t)) / 2
// Long glides hold one pace, with a short ramp at each end
const RAMP = 0.05
const steady = (t) => {
  if (t > 0.5) return 1 - steady(1 - t)
  return (t < RAMP ? (t * t) / (2 * RAMP) : t - RAMP / 2) / (1 - RAMP)
}

// `long` describes gaps with a trip that needs more time: { [index of the section before]: { ms, span } }
// span() gives the scroll positions where the trip starts and ends. Panels move at normal speed outside it.
export function installGlide(sections, isStill, long = {}) {
  let frame = 0
  let gliding = false
  // Easing back to the section it never really left
  let returning = false
  let ends = 0
  let began = 0
  let heading = 1
  let touching = false
  let direction = 1
  let lastY = scrollY
  let idle = 0
  // Scrolling caused by a wheel or finger may be taken over until this time.
  let pushedUntil = 0
  // Leftover trackpad momentum is ignored until this time.
  let lockedUntil = 0
  let lastWheel = 0
  let lastDelta = 0

  // The scroll positions at which each section is at rest: [first, last]
  const rests = () => {
    const style = getComputedStyle(document.documentElement)
    const padTop = parseFloat(style.scrollPaddingTop)
    const room = innerHeight - parseFloat(style.scrollPaddingBottom)
    const max = document.documentElement.scrollHeight - innerHeight
    return sections.map((section, i) => {
      const { top, bottom, height } = section.getBoundingClientRect()
      if (i === 0) return [0, height <= innerHeight + 1 ? 0 : bottom + scrollY - room]
      const last = i === sections.length - 1 ? max : bottom + scrollY - room
      // The section's own padding already leaves space above it.
      const start = Math.max(Math.min(top + scrollY - padTop, max), 0)
      return [start, Math.max(start, last)]
    })
  }

  // The section at rest, or the nearest one
  const current = () => {
    const away = rests().map(([a, b]) => Math.max(a - scrollY, scrollY - b, 0))
    return away.indexOf(Math.min(...away))
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    gliding = returning = false
  }

  // The legs of a glide: [from, to, duration, pace]
  const plan = (from, goal, hurry) => {
    const spots = rests()
    if (returning) return [[from, goal, SPRING, glideBack]]
    const low = Math.min(from, goal)
    const high = Math.max(from, goal)
    const gap = spots.findIndex((_, i) => i < spots.length - 1 && low >= spots[i][0] - SLACK && high <= spots[i + 1][1] + SLACK)
    if (!long[gap]) return [[from, goal, DURATION, ease]]
    const { ms, span } = long[gap]
    const [start, end] = span()
    const turns = [start, end].filter((y) => y > low && y < high)
    if (goal < from) turns.reverse()
    const stops = [from, ...turns, goal]
    return stops.slice(1).map((to, i) => {
      const middle = (stops[i] + to) / 2
      if (middle < start || middle > end) return [stops[i], to, PANEL, ease]
      const time = (ms * Math.abs(to - stops[i])) / (end - start)
      return [stops[i], to, hurry ? Math.min(HURRY, time) : time, steady]
    })
  }

  const glide = (goal, { hurry = false, back = false } = {}) => {
    stop()
    gliding = true
    returning = back
    began = performance.now()
    heading = Math.sign(goal - scrollY) || 1
    const legs = isStill() ? [[scrollY, goal, 0, ease]] : plan(scrollY, goal, hurry)
    ends = began + legs.reduce((sum, leg) => sum + leg[2], 0)
    const step = (now) => {
      let spent = Math.max(now - began, 0)
      let n = 0
      while (n < legs.length - 1 && spent >= legs[n][2]) spent -= legs[n++][2]
      const [from, to, duration, pace] = legs[n]
      const t = duration ? Math.min(spent / duration, 1) : 1
      scrollTo({ top: from + (to - from) * pace(t), behavior: 'instant' })
      if (n < legs.length - 1 || t < 1) frame = requestAnimationFrame(step)
      else {
        lockedUntil = returning ? 0 : now + 600
        gliding = returning = false
        pushedUntil = 0
      }
    }
    frame = requestAnimationFrame(step)
  }

  // Where to go from y, or null to leave the page alone.
  // Close to an edge the page is free to move, and returns to that edge once it is idle.
  const goalFrom = (y, idling = false) => {
    const spots = rests()
    const slip = give()
    for (let i = 0; i < spots.length - 1; i++) {
      const before = spots[i][1]
      const after = spots[i + 1][0]
      if (y <= before + SLACK || y >= after - SLACK) continue
      if (y - before <= slip) return idling ? before : null
      if (after - y <= slip) return idling ? after : null
      return direction > 0 ? after : before
    }
    return null
  }
  const settle = (idling) => {
    if (gliding || touching) return
    const goal = goalFrom(scrollY, idling)
    if (goal !== null) glide(goal, { back: Math.abs(goal - scrollY) <= give() })
  }
  const rest = () => settle(true)
  const waitForRest = () => {
    clearTimeout(idle)
    idle = setTimeout(rest, 160)
  }

  const wheel = (e) => {
    if (e.ctrlKey || !e.deltaY) return
    const now = performance.now()
    const delta = e.deltaY * [1, 16, innerHeight][e.deltaMode]
    const fresh = now - lastWheel > 150 || Math.abs(delta) > Math.abs(lastDelta) * 1.5 + 4
    lastWheel = now
    lastDelta = delta
    // During a long glide, a new push speeds it up or turns it around.
    if (gliding && fresh && now - began > 1200 && ends - now > HURRY) {
      direction = Math.sign(delta)
      const goal = goalFrom(scrollY)
      if (goal !== null) glide(goal, { hurry: direction === heading })
    }
    if (returning) stop()
    if (gliding || (now < lockedUntil && !fresh)) {
      if (e.cancelable) e.preventDefault()
      return
    }
    lockedUntil = 0
    direction = Math.sign(delta)
    pushedUntil = now + 400
    const goal = goalFrom(scrollY + delta)
    if (goal === null || (goal - scrollY) * direction <= 0) return
    if (e.cancelable) e.preventDefault()
    glide(goal)
  }
  const scrolled = () => {
    if (gliding) {
      lastY = scrollY
      return
    }
    if (scrollY !== lastY) direction = Math.sign(scrollY - lastY)
    lastY = scrollY
    if (performance.now() < pushedUntil) settle(false)
    waitForRest()
  }
  const touchStart = () => {
    touching = true
    stop()
  }
  const touchEnd = (e) => {
    if (e.touches.length) return
    touching = false
    pushedUntil = performance.now() + 3000
    settle(false)
    waitForRest()
  }
  // Links and keys move the page themselves.
  const release = (e) => {
    pushedUntil = 0
    if (e.type === 'keydown') return stop()
    const link = e.target.closest?.('a[href^="#"]')
    if (!link) return
    stop()
    const to = sections.findIndex((s) => `#${s.id}` === link.hash)
    const from = current()
    const gap = Math.min(from, to)
    if (to < 0 || from === to || isStill()) return
    // A click on the next stop rides the long gap. A longer trip across it cuts straight there.
    if (long[gap] && Math.abs(to - from) === 1 && e.detail) {
      e.preventDefault()
      history.pushState(null, '', link.hash)
      direction = to - from
      glide(rests()[to][0])
    } else if (Object.keys(long).some((g) => gap <= g && Math.max(from, to) > g)) {
      const root = document.documentElement
      root.style.scrollBehavior = 'auto'
      setTimeout(() => { root.style.scrollBehavior = '' }, 100)
    }
  }

  const listeners = [
    ['wheel', wheel, { passive: false }],
    ['scroll', scrolled, { passive: true }],
    ['scrollend', waitForRest],
    ['touchstart', touchStart, { passive: true }],
    ['touchend', touchEnd, { passive: true }],
    ['touchcancel', touchEnd, { passive: true }],
    ['keydown', release],
    ['click', release],
  ]
  listeners.forEach(([type, f, options]) => addEventListener(type, f, options))
  return () => {
    stop()
    clearTimeout(idle)
    listeners.forEach(([type, f, options]) => removeEventListener(type, f, options))
  }
}
