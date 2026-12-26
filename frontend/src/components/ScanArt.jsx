// A static point cloud with a shallow profile, drawn once at module load.
const points = []
for (let j = -40; j <= 40; j++) {
  const v = j / 41
  for (let i = -35; i <= 35; i++) {
    const a = i / 35 * 1.61
    const u = Math.sin(a) * Math.sqrt(1 - v * v)
    const bump = (x, y, w, h) => Math.exp(-(((Math.abs(u) - x) / w) ** 2 + ((v - y) / h) ** 2))
    const cheek = bump(.48, .14, .32, .21)
    const eye = bump(.38, -.09, .24, .10)
    const brow = bump(.39, -.22, .3, .085)
    const lips = bump(0, .51, .27, .034) + bump(0, .59, .24, .052)
    const nose = bump(0, .13, .135, .28) + bump(0, .265, .19, .075)
    const z = Math.cos(a) * Math.sqrt(1 - v * v) + .19 * nose + .07 * lips + .1 * cheek - .15 * eye + .08 * brow
    const x = 162 + u * 99 * (1 - .28 * Math.max(0, v)) - (z - .5) * 49
    const y = 157 + v * 137 + z * 8
    points.push(<circle key={j + '/' + i} cx={x.toFixed(1)} cy={y.toFixed(1)}
      r={(.48 + z * .68).toFixed(1)} opacity={Math.min(1, .1 + z * .58 + .28 * (brow + nose + lips) - .27 * eye).toFixed(2)} />)
  }
}

export default function ScanArt() {
  return <svg className="scan-art" viewBox="0 0 320 320" aria-hidden="true" fill="currentColor">
    {points}
    <path d="M15 54V32Q15 18 29 18H51 M269 18H291Q305 18 305 32V54 M15 266V288Q15 302 29 302H51 M269 302H291Q305 302 305 288V266"
      stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M5 174H315" stroke="currentColor" strokeWidth="1.4" className="beam" />
    <circle cx="5" cy="174" r="3" /><circle cx="315" cy="174" r="3" />
  </svg>
}
