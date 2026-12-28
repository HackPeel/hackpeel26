import * as THREE from 'three'

const WIDTH = 1536
const DISPLAY = '"Dela Gothic One", sans-serif'

const load = (src) => new Promise((done) => {
  const image = new Image()
  image.onload = () => done(image)
  // A sponsor without a logo gets its name in type.
  image.onerror = () => done(null)
  image.src = src
})

// One tier's board: its name on top, then its sponsors' logos at matching visual sizes.
export function billboard({ tier, dark, members }, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = Math.round((WIDTH * h) / w)
  const x = canvas.getContext('2d')
  const ink = dark ? '#ffffff' : '#0b3a66'
  const title = canvas.height * 0.2
  x.fillStyle = dark ? '#0f4a80' : '#ffffff'
  x.fillRect(0, 0, WIDTH, canvas.height)
  x.fillStyle = dark ? '#7fd0ff' : '#b5e3ff'
  x.fillRect(0, 0, WIDTH, title)
  x.fillStyle = '#0b3a66'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = `${title * 0.62}px ${DISPLAY}`
  x.fillText(`${tier} sponsors`, WIDTH / 2, title * 0.53)

  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  Promise.all(members.map((m) => (m.logo ? load(m.logo) : null))).then((images) => {
    x.fillStyle = ink
    x.textAlign = 'left'
    // Sizes are for a logo one unit high. A symbol has its sponsor's name beside it.
    x.font = `100px ${DISPLAY}`
    const items = members.map((m, i) => {
      const image = images[i]
      const text = !image || m.symbol ? m.name : ''
      const type = image ? 0.42 : 0.6
      const mark = image ? image.width / image.height : 0
      const gap = image && text ? 0.2 : 0
      return { image, text, type, mark, gap, wide: mark + gap + (x.measureText(text).width / 100) * type }
    })
    const perRow = members.length > 3 ? 2 : members.length
    const rows = Math.ceil(items.length / perRow)
    const rowHeight = (canvas.height - title) / rows
    items.forEach((item, i) => {
      const row = items.slice(Math.floor(i / perRow) * perRow).slice(0, perRow)
      // Wider logos get wider cells.
      const share = (it) => Math.sqrt(it.wide)
      const total = row.reduce((sum, it) => sum + share(it), 0)
      const cell = rows > 1 ? WIDTH / perRow : (WIDTH * share(item)) / total
      const left = rows > 1 ? (i % perRow) * cell : (WIDTH * row.slice(0, i % perRow).reduce((sum, it) => sum + share(it), 0)) / total
      const height = Math.min(rowHeight * 0.7, (cell * 0.84) / item.wide)
      const top = title + Math.floor(i / perRow) * rowHeight + rowHeight / 2
      const start = left + (cell - height * item.wide) / 2
      if (item.image) x.drawImage(item.image, start, top - height / 2, height * item.mark, height)
      if (item.text) {
        x.font = `${height * item.type}px ${DISPLAY}`
        x.fillText(item.text, start + height * (item.mark + item.gap), top)
      }
    })
    map.needsUpdate = true
  })

  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }))
}
