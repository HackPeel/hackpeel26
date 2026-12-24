// Any push past the edge of a section glides exactly to the neighbouring one.
// Sections taller than the screen still scroll normally until their edge.
const DURATION = 1400
// Another push part-way through a long glide finishes it in this time.
const HURRY = 5000
const SLACK = 2

// Quick to leave, soft to land
const ease = (t) => (1 - (1 - t) ** 3 + t * t * (3 - 2 * t)) / 2
// Long glides hold one pace, with a short ramp at each end
const RAMP = 0.05
const steady = (t) => {
  if (t > 0.5) return 1 - steady(1 - t)
  return (t < RAMP ? (t * t) / (2 * RAMP) : t - RAMP / 2) / (1 - RAMP)
}

// `long` gives a duration for gaps that need more time: { [index of the section before]: ms }
export function installGlide(sections, isStill, long = {}) {
  let frame = 0
  let gliding = false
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
    gliding = false
  }

  const glide = (goal, hurry = false) => {
    stop()
    gliding = true
    const from = scrollY
    began = performance.now()
    heading = Math.sign(goal - from) || 1
    const spots = rests()
    const gap = spots.findIndex((_, i) => i < spots.length - 1 && Math.min(from, goal) >= spots[i][0] - SLACK && Math.max(from, goal) <= spots[i + 1][1] + SLACK)
    let duration = DURATION
    if (long[gap]) {
      const share = Math.abs(goal - from) / (spots[gap + 1][0] - spots[gap][1])
      duration = Math.max(hurry ? Math.min(HURRY, long[gap] * share) : long[gap] * share, DURATION)
    }
    const pace = duration > DURATION ? steady : ease
    if (isStill()) duration = 0
    ends = began + duration
    const step = (now) => {
      const t = duration ? Math.min(Math.max(now - began, 0) / duration, 1) : 1
      scrollTo({ top: from + (goal - from) * pace(t), behavior: 'instant' })
      if (t < 1) frame = requestAnimationFrame(step)
      else {
        gliding = false
        pushedUntil = 0
        lockedUntil = now + 600
      }
    }
    frame = requestAnimationFrame(step)
  }

  // Where to go from y, or null when y is a resting place
  const goalFrom = (y) => {
    const spots = rests()
    for (let i = 0; i < spots.length - 1; i++) {
      if (y > spots[i][1] + SLACK && y < spots[i + 1][0] - SLACK) return direction > 0 ? spots[i + 1][0] : spots[i][1]
    }
    return null
  }
  const settle = () => {
    if (gliding || touching) return
    const goal = goalFrom(scrollY)
    if (goal !== null) glide(goal)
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
      if (goal !== null) glide(goal, direction === heading)
    }
    if (gliding || (now < lockedUntil && !fresh)) {
      if (e.cancelable) e.preventDefault()
      return
    }
    lockedUntil = 0
    direction = Math.sign(delta)
    pushedUntil = now + 400
    const goal = goalFrom(scrollY + delta + direction * SLACK)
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
    if (performance.now() < pushedUntil) settle()
    if ('onscrollend' in window) return
    clearTimeout(idle)
    idle = setTimeout(settle, 160)
  }
  const touchStart = () => {
    touching = true
    stop()
  }
  const touchEnd = (e) => {
    if (e.touches.length) return
    touching = false
    pushedUntil = performance.now() + 3000
    settle()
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
    ['scrollend', settle],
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
