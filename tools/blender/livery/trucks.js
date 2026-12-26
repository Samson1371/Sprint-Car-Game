// Paints the track crew's pickups onto the sign sheet: body sides, tailgates, grilles, tops, glass and wheels.
// The side is drawn with the nose at the left. track/pickup.py lays it on both sides, so it carries no writing.
window.drawTrucks = ({ g, at, fill, text, lay, rand }) => {
  const MUD = ['#7a5236', '#64402a', '#8d6545']
  const X = (z) => ((2.66 - z) / 5.28) * 512
  const Y = (y) => ((1.22 - y) / 0.84) * 128
  const shade = (x0, y0, x1, y1, stops, w, h) => { const s = g.createLinearGradient(x0, y0, x1, y1); for (const [p, c] of stops) s.addColorStop(p, c); g.fillStyle = s; g.fillRect(0, 0, w, h) }
  const line = (pts, col, width) => { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() }
  const specks = (n, place, size, alpha) => { for (let i = 0; i < n; i++) { const [x, y] = place(); g.globalAlpha = alpha * (0.4 + rand() * 0.6); g.fillStyle = MUD[Math.floor(rand() * 3)]; g.beginPath(); g.ellipse(x, y, size * (0.4 + rand()), size * (0.3 + rand() * 0.8), rand() * 3, 0, 7); g.fill() } g.globalAlpha = 1 }
  /** Paint that has stood outside: blotches, and dust lying on it. */
  const weather = (w, h, dust) => {
    lay('concrete', w, h, { mode: 'overlay', alpha: 0.35, tile: 256, filter: 'brightness(1.25) contrast(1.8)' })
    g.globalAlpha = dust; fill(w, h, '#a5835f'); g.globalAlpha = 1
  }

  const trucks = [
    { paint: '#d9d5ca', low: '#2d4a74', stripe: '#2d4a74', rust: 0.5 },
    { paint: '#8f2119', low: '#8f2119', stripe: '#d8cdb4', rust: 0.9 },
    { paint: '#c8931c', low: '#c8931c', stripe: '#1f1d1b', rust: 0.4 },
    { paint: '#2c4d7e', low: '#b9b8b0', stripe: '#b9b8b0', rust: 0.7 },
  ]
  trucks.forEach(({ paint, low, stripe, rust }, i) => {
    at('side' + i, (w, h) => {
      fill(w, h, paint); g.fillStyle = low; g.fillRect(0, Y(0.74), w, h); g.fillStyle = stripe; g.fillRect(0, Y(0.80), w, 5)
      // The body curves: it catches the lamps along the shoulder and turns away below the crease.
      shade(0, 0, 0, h, [[0, 'rgba(255,250,235,0.10)'], [0.16, 'rgba(255,250,235,0.42)'], [0.26, 'rgba(255,250,235,0.05)'], [0.40, 'rgba(0,0,0,0)'], [0.42, 'rgba(0,0,0,0.26)'], [0.62, 'rgba(0,0,0,0.10)'], [1, 'rgba(0,0,0,0.45)']], w, h)
      weather(w, h, 0.10)
      const gap = 'rgba(10,8,6,0.85)', edge = 'rgba(255,245,225,0.28)'
      g.fillStyle = '#0d0b0a'; g.fillRect(X(-0.51), 0, 5, h)                                               // between cab and bed
      for (const z of [0.98, -0.03]) { line([[X(z), 0], [X(z), Y(0.50)]], gap, 2.2); line([[X(z) + 2, 0], [X(z) + 2, Y(0.50)]], edge, 1) }
      line([[X(0.98), Y(0.50)], [X(-0.03), Y(0.50)]], gap, 2.2)
      line([[X(2.55), Y(1.0)], [X(1.0), Y(1.13)]], gap, 1.6)                                              // the hood's shut line
      line([[X(0.98), Y(0.47)], [X(-0.03), Y(0.47)]], 'rgba(0,0,0,0.5)', 5)
      g.fillStyle = '#151312'; g.fillRect(X(0.17), Y(1.055), 17, 6); g.fillStyle = '#b9b6ae'; g.fillRect(X(0.17) + 1, Y(1.055) + 1, 14, 2)
      g.strokeStyle = gap; g.lineWidth = 1.5; g.strokeRect(X(-0.72), Y(1.06), 17, 19)                      // fuel door
      g.fillStyle = '#c9761d'; g.fillRect(X(2.52), Y(0.86), 12, 6); g.fillStyle = '#8d1b14'; g.fillRect(X(-2.42), Y(0.86), 10, 6)
      for (const z of [1.65, -1.65]) {
        const x = X(z), y = Y(0.40), r = (0.51 / 0.84) * 128
        const halo = g.createRadialGradient(x, y, r, x, y, r * 1.55); halo.addColorStop(0, 'rgba(112,74,48,0.85)'); halo.addColorStop(0.35, 'rgba(112,74,48,0.35)'); halo.addColorStop(1, 'rgba(112,74,48,0)')
        g.fillStyle = halo; g.fillRect(x - r * 1.6, 0, r * 3.2, h)
        line(Array.from({ length: 21 }, (_, k) => [x - Math.cos((k / 20) * Math.PI) * (r + 2.5) * 0.63, y - Math.sin((k / 20) * Math.PI) * (r + 2.5)]), 'rgba(20,14,10,0.7)', 3)
        specks(26 * rust, () => { const a = rand() * Math.PI; return [x + Math.cos(a) * r * 0.68, y - Math.sin(a) * r * 1.06] }, 2.6, 0.9)
        specks(120, () => [x + rand() * 95 - 12, h - Math.pow(rand(), 1.5) * 92], 1.5, 0.75)               // thrown back off the tire
      }
      shade(0, Y(0.86), 0, h, [[0, 'rgba(118,80,52,0)'], [0.6, 'rgba(118,80,52,0.45)'], [1, 'rgba(104,68,44,0.92)']], w, h)
      specks(260, () => [rand() * w, h - Math.pow(rand(), 2.2) * 100], 1.5, 0.7)
    })
    at('tailgate' + i, (w, h) => {
      fill(w, h, paint); shade(0, 0, 0, h, [[0, 'rgba(255,250,235,0.35)'], [0.25, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.35)']], w, h); weather(w, h, 0.14)
      g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 2; g.strokeRect(20, 13, w - 40, 30); g.strokeStyle = 'rgba(255,245,225,0.25)'; g.lineWidth = 1; g.strokeRect(22, 15, w - 44, 28)
      line([[12, 0], [12, h - 8]], 'rgba(8,6,5,0.85)', 1.6); line([[w - 12, 0], [w - 12, h - 8]], 'rgba(8,6,5,0.85)', 1.6)
      g.fillStyle = '#161413'; g.fillRect(w / 2 - 9, 4, 18, 6); g.fillStyle = stripe; g.fillRect(26, 27, w - 52, 3)
      g.fillStyle = '#6e1711'; g.fillRect(1, 8, 9, 34); g.fillRect(w - 10, 8, 9, 34)
      shade(0, h * 0.35, 0, h, [[0, 'rgba(118,80,52,0)'], [1, 'rgba(110,72,46,0.9)']], w, h); specks(110, () => [rand() * w, h - Math.pow(rand(), 1.7) * h], 1.2, 0.7)
    })
    at('front' + i, (w, h) => {
      fill(w, h, paint); shade(0, 0, 0, h, [[0, 'rgba(255,250,235,0.3)'], [0.2, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.4)']], w, h)
      g.fillStyle = '#b8b5ad'; g.fillRect(6, 7, w - 12, 28); g.fillStyle = '#0c0b0b'; g.fillRect(36, 10, w - 72, 22); g.fillRect(8, 9, 26, 24); g.fillRect(w - 34, 9, 26, 24)
      g.fillStyle = '#6f6d69'; for (let y = 13; y < 31; y += 5) g.fillRect(36, y, w - 72, 1.6); g.fillStyle = '#b8b5ad'; g.fillRect(w / 2 - 2, 9, 4, 24)
      g.fillStyle = '#e9dcbc'; g.fillRect(10, 11, 22, 15); g.fillRect(w - 32, 11, 22, 15); g.fillStyle = '#c9761d'; g.fillRect(10, 28, 22, 4); g.fillRect(w - 32, 28, 22, 4)
      g.fillStyle = '#0c0b0b'; g.fillRect(40, 46, w - 80, 9)
      shade(0, h * 0.3, 0, h, [[0, 'rgba(118,80,52,0)'], [1, 'rgba(110,72,46,0.8)']], w, h); specks(120, () => [rand() * w, h - Math.pow(rand(), 1.4) * h], 1, 0.65)
    })
    at('top' + i, (w, h) => {
      fill(w, h, paint); weather(w, h, 0.22)
      for (const x of [0.2, 0.8]) { line([[w * x, 0], [w * x, h]], 'rgba(0,0,0,0.25)', 1.5); line([[w * x + 2, 0], [w * x + 2, h]], 'rgba(255,245,225,0.22)', 1.2) }
      specks(60, () => [rand() * w, rand() * h], 1, 0.4)
    })
  })

  at('glass', (w, h) => {
    // Dark inside, with the lit track and a row of lamps lying across it.
    shade(0, 0, 0, h, [[0, '#2a3036'], [0.45, '#14181b'], [0.62, '#3a2f25'], [0.70, '#1a1714'], [1, '#0d0d0d']], w, h)
    g.fillStyle = 'rgba(214,226,236,0.13)'; g.beginPath(); g.moveTo(w * 0.16, 0); g.lineTo(w * 0.42, 0); g.lineTo(w * 0.24, h); g.lineTo(-2, h); g.fill()
    g.fillStyle = 'rgba(255,240,210,0.75)'; for (let k = 0; k < 4; k++) g.fillRect(w * 0.62 + k * 5, 8, 3, 2)
    shade(0, h * 0.6, 0, h, [[0, 'rgba(150,118,86,0)'], [1, 'rgba(150,118,86,0.45)']], w, h)
  })
  at('truckwheel', (w, h) => {
    fill(w, h, '#1b1918'); const disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.fill() }
    disc(31, '#2c2622'); disc(28, '#1c1a19'); disc(20, '#0e0d0d'); disc(18.5, '#a5a29a'); disc(16, '#7d7a73')
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.fillStyle = '#171514'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 12, h / 2 + Math.sin(a) * 12, 2.7, 0, 7); g.fill() }
    disc(7, '#bcb8ae'); disc(4, '#3a3632')
    g.globalAlpha = 0.34; disc(32, '#7a5236'); g.globalAlpha = 1; specks(110, () => { const a = rand() * 7, r = Math.sqrt(rand()) * 31; return [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r] }, 1.1, 0.6)
  })
  at('doorsign', (w, h) => {
    fill(w, h, '#e9e0c6'); g.strokeStyle = '#a3241c'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8)
    text('RED HOLLOW', w / 2, h * 0.36, w * 0.80, h * 0.30, 'Alfa Slab One', '#a3241c'); text('TRACK CREW', w / 2, h * 0.70, w * 0.70, h * 0.22, 'Barlow Condensed', '#231d18')
    g.globalAlpha = 0.16; fill(w, h, '#7a5236'); g.globalAlpha = 1
  })
  at('bedfloor', (w, h) => { fill(w, h, '#24211f'); for (let x = 4; x < w; x += 9) { g.fillStyle = '#171514'; g.fillRect(x, 0, 3, h) } g.globalAlpha = 0.4; fill(w, h, '#6b4a33'); g.globalAlpha = 1; specks(150, () => [rand() * w, rand() * h], 2.2, 0.7) })
}
