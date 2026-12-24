import { useMemo } from 'react'

// Flat version of the ride. Shows while the 3D scene loads and wherever WebGL is missing.
const sky = 'linear-gradient(#1f78d6, #62b2f0 45%, #cfe9fb 78%)'
const scenes = [
  { near: '#5f8fb8', ground: '#35d8f8', height: [20, 60] },
  { near: '#6f9cc2', ground: '#7dba58', height: [50, 130] },
  { near: '#3f6f9c', ground: '#6fae5c', height: [170, 430] },
  { near: '#7fa8cc', ground: '#74b35f', height: [40, 80] },
  { near: '#6b97bf', ground: '#74b35f', height: [40, 120] },
  { near: '#5a88b0', ground: '#7dba58', height: [50, 150] },
]

function skyline([low, high], seed, step) {
  let path = 'M0 640'
  for (let x = 0, i = seed; x < 1600; x += step, i++) {
    const wave = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
    path += `V${Math.round(640 - low - wave * (high - low))}H${x + step - 14}V640H${x + step}`
  }
  return `${path}V700H0Z`
}

export default function Skyline({ stop }) {
  const paths = useMemo(
    () => scenes.map((s, i) => [skyline(s.height.map((h) => h * 1.35), i * 40 + 7, 74), skyline(s.height, i * 40, 98)]),
    [],
  )
  return scenes.map((s, i) => (
    <div key={s.near} className="skyline" data-on={i === stop} style={{ background: sky }}>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <g fill="#fff">
          {[[230, 190, 1], [760, 110, 0.7], [1270, 230, 1.2]].map(([x, y, k]) => (
            <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M-120 40a38 38 0 0 1 12-74a62 62 0 0 1 112-26a48 48 0 0 1 76 34a34 34 0 0 1 20 66Z" />
          ))}
        </g>
        <path d={paths[i][0]} fill="#a9cbe6" />
        <path d={paths[i][1]} fill={s.near} />
        {i === 2 && (
          <path fill="#ffffff" d="M700 640C700 520 744 470 728 360C716 270 690 230 706 130H826C842 230 800 280 812 370C824 470 846 520 832 640ZM884 640C892 540 860 480 876 390C890 310 914 280 900 200H1006C1020 290 986 320 990 400C994 490 1026 540 1012 640Z" />
        )}
        <path d="M0 640H1600V900H0Z" fill={s.ground} />
        <path d="M0 690H1600" stroke="#fff" strokeWidth="6" />
        <g transform="translate(820 612)">
          <path d="M34 0H506Q528 0 536 26L546 72H-6L4 26Q12 0 34 0Z" fill="#fff" />
          <path d="M-4 54H544V72H-6Z" fill="#0b1f3a" />
          <path d="M40 14H140V40H40ZM156 14H256V40H156ZM284 14H384V40H284ZM400 14H500V40H400Z" fill="#17324f" />
        </g>
      </svg>
    </div>
  ))
}
