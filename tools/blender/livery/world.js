// Paints the signs, walls, haulers and plain surfaces around the track. Runs in a browser page (see render-world.mjs).
// Every business, driver and track name here is made up.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
window.drawWorld = async (atlas) => {
  await document.fonts.ready
  const c = document.createElement('canvas'); c.width = c.height = atlas.size
  const g = c.getContext('2d'), R = atlas.rects, rand = rng(12)
  const W700 = { 'Barlow Condensed': 700, 'Passion One': 900 }
  const at = (name, fn) => { const [x, y, w, h] = R[name]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore() }
  const fill = (w, h, col) => { g.fillStyle = col; g.fillRect(0, 0, w, h) }
  function text(str, cx, cy, maxW, maxH, font, col, o = {}) {
    g.save(); g.translate(cx, cy); if (o.rot) g.rotate(o.rot); if (o.skew) g.transform(1, 0, -o.skew, 1, 0, 0)
    g.font = `${W700[font] || 400} 100px "${font}"`; g.textAlign = 'center'
    const m = g.measureText(str), tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    const s = Math.min(maxW / tw, maxH / th); g.scale(Math.min(maxW / tw, s * (o.stretch || 1.15)), s)
    const ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    g.lineJoin = 'round'
    if (o.shadow) { g.fillStyle = o.shadow; g.fillText(str, ox + 5, oy + 6) }
    if (o.line) { g.strokeStyle = o.line; g.lineWidth = 12; g.strokeText(str, ox, oy) }
    g.fillStyle = col; g.fillText(str, ox, oy); g.restore()
  }
  // Age: weather streaks, clay thrown up from the bottom, flaking paint.
  function age(w, h, mud = 1, flakes = 40) {
    for (let i = 0; i < w / 5; i++) { g.globalAlpha = 0.03 + rand() * 0.09; g.fillStyle = rand() > 0.4 ? '#3b2c20' : '#f0e8d8'; g.fillRect(rand() * w, 0, 1 + rand() * 5, h * (0.3 + rand() * 0.7)) }
    for (let i = 0; i < flakes; i++) { g.globalAlpha = 0.35 + rand() * 0.4; g.fillStyle = rand() > 0.5 ? '#8a7a66' : '#5b4a3a'; g.beginPath(); g.ellipse(rand() * w, rand() * h, 1 + rand() * 6, 0.6 + rand() * 2.5, rand() * 3, 0, 7); g.fill() }
    const s = g.createLinearGradient(0, h * 0.35, 0, h); s.addColorStop(0, 'rgba(112,70,42,0)'); s.addColorStop(1, `rgba(112,70,42,${0.75 * mud})`); g.globalAlpha = 1; g.fillStyle = s; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 220 * mud; i++) { const y = h * (1 - Math.pow(rand(), 1.8)); g.globalAlpha = 0.25 + rand() * 0.6; g.fillStyle = rand() > 0.5 ? '#6d4429' : '#4d2f1d'; g.beginPath(); g.ellipse(rand() * w, y, 0.8 + rand() * 4, 0.8 + rand() * 3, 0, 0, 7); g.fill() }
    g.globalAlpha = 1
  }
  const A = 'Alfa Slab One', P = 'Passion One', B = 'Barlow Condensed', K = 'Kaushan Script', RS = 'Racing Sans One', O = 'Oleo Script', S = 'Cabin Sketch'
  const ads = [
    ['#e8dfc6', (w, h) => { text('TWO TRACK FEED', w / 2, h * 0.42, w * 0.86, h * 0.46, A, '#8c1c18'); text('CORN - OATS - SALT BLOCKS', w / 2, h * 0.80, w * 0.7, h * 0.16, B, '#2a221c') }],
    ['#1f3f6e', (w, h) => { text("Orrin's Garage", w * 0.37, h * 0.46, w * 0.64, h * 0.56, O, '#f4ead0'); text('24 HR TOW', w * 0.865, h * 0.5, w * 0.19, h * 0.22, B, '#e8b32a') }],
    ['#d9a320', (w, h) => { text('MUDDY LANE EXCAVATING', w / 2, h * 0.45, w * 0.92, h * 0.44, P, '#1b1a18'); g.fillStyle = '#1b1a18'; g.fillRect(0, h * 0.78, w, h * 0.06) }],
    ['#e9e4d6', (w, h) => { text("Dorrit's Pie", w * 0.36, h * 0.48, w * 0.60, h * 0.46, K, '#245a3a'); g.fillStyle = '#b22c22'; g.beginPath(); g.arc(w * 0.84, h * 0.46, h * 0.36, 0, 7); g.fill(); text('EAT', w * 0.84, h * 0.46, h * 0.5, h * 0.3, A, '#f4ead0') }],
    ['#7d1916', (w, h) => { text('BRANNICK SEPTIC', w / 2, h * 0.40, w * 0.86, h * 0.42, A, '#f0e4c4'); text('WE HAUL WHAT YOU WON\'T', w / 2, h * 0.80, w * 0.7, h * 0.18, B, '#e3b341') }],
    ['#23211f', (w, h) => { text('HOT SLAG WELD & FAB', w / 2, h * 0.5, w * 0.88, h * 0.48, RS, '#e8792b', { skew: 0.1 }) }],
    ['#dcd6c6', (w, h) => { g.fillStyle = '#2a5c39'; g.fillRect(0, 0, w * 0.24, h); text('32', w * 0.12, h * 0.5, w * 0.16, h * 0.5, A, '#f0e4c4'); text('ODD ACRE SOD FARM', w * 0.61, h * 0.5, w * 0.68, h * 0.48, P, '#2a5c39') }],
    ['#2b5f63', (w, h) => { text('Grumpy Heron Campground', w / 2, h * 0.46, w * 0.88, h * 0.54, K, '#f2ead2') }],
    ['#efe7d0', (w, h) => { text('GUS & DOT', w * 0.25, h * 0.42, w * 0.40, h * 0.5, S, '#1c2f57'); text('HARDWARE', w * 0.745, h * 0.42, w * 0.41, h * 0.40, A, '#a3241c'); text('NAILS BY THE POUND', w * 0.5, h * 0.82, w * 0.5, h * 0.15, B, '#1c2f57') }],
    ['#b4491d', (w, h) => { text('CLINKER BRICK & BLOCK', w / 2, h * 0.5, w * 0.9, h * 0.44, P, '#f6ead0', { shadow: '#3b1a0c' }) }],
    ['#1d1c1c', (w, h) => { g.fillStyle = '#d9a320'; for (let i = -1; i < 12; i++) { g.beginPath(); g.moveTo(i * 60, h); g.lineTo(i * 60 + 30, h); g.lineTo(i * 60 + 62, h * 0.8); g.lineTo(i * 60 + 32, h * 0.8); g.fill() } text('TURNBUCKLE CRANE CO.', w / 2, h * 0.40, w * 0.9, h * 0.42, B, '#f0e8d4') }],
    ['#e6dcc0', (w, h) => { text('LEFT DRYER HAIR SHOP', w / 2, h * 0.46, w * 0.86, h * 0.54, O, '#7c2242') }],
    ['#31452c', (w, h) => { text('WOBBLY FURROW SEED CO.', w / 2, h * 0.48, w * 0.9, h * 0.42, A, '#e9d9a4') }],
    ['#d8d3c5', (w, h) => { text('YOUR SIGN HERE', w / 2, h * 0.42, w * 0.8, h * 0.44, S, '#2b2723'); text('ASK AT THE TICKET BOOTH', w / 2, h * 0.80, w * 0.6, h * 0.16, B, '#a3241c') }],
    ['#284a80', (w, h) => { g.fillStyle = '#efe7d0'; g.fillRect(0, h * 0.12, w, h * 0.06); g.fillRect(0, h * 0.82, w, h * 0.06); text('TWICE GONE AUCTION', w / 2, h * 0.5, w * 0.9, h * 0.42, P, '#efe7d0') }],
    ['#c9b98d', (w, h) => { text('CROOKED BOARD LUMBER', w / 2, h * 0.5, w * 0.88, h * 0.48, A, '#3a2415') }],
  ]
  ads.forEach(([bg, fn], i) => at('ad' + i, (w, h) => { fill(w, h, bg); fn(w, h); g.strokeStyle = 'rgba(30,20,12,0.55)'; g.lineWidth = 5; g.strokeRect(1, 1, w - 2, h - 2); g.strokeStyle = 'rgba(30,20,12,0.22)'; g.lineWidth = 1.5; for (const y of [0.33, 0.66]) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke() } age(w, h, 0.8) }))
  for (const n of ['plain0', 'plain1', 'plain2']) at(n, (w, h) => {
    fill(w, h, '#c9c4b6'); g.fillStyle = '#a3241c'; g.fillRect(0, 0, w, h * 0.10)
    g.strokeStyle = 'rgba(40,30,20,0.6)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h)
    if (n !== 'plain0') for (let i = 0; i < (n === 'plain2' ? 16 : 6); i++) { g.globalAlpha = 0.25 + rand() * 0.5; g.strokeStyle = '#1d1a18'; g.lineWidth = 2 + rand() * 9; const y = h * (0.25 + rand() * 0.5), x = rand() * w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 8 + rand() * 16, x + 90 + rand() * 190, y + rand() * 14); g.stroke() } g.globalAlpha = 1
    age(w, h, 1.2, 90)
  })
  at('checker', (w, h) => { const n = 4, s = h / n; for (let y = 0; y < n; y++) for (let x = 0; x < w / s; x++) { g.fillStyle = (x + y) % 2 ? '#1a1918' : '#e6e1d4'; g.fillRect(x * s, y * s, s + 1, s + 1) } age(w, h, 0.4, 20) })
  const boards = [
    ['#e9e0c6', (w, h) => { text('RED HOLLOW', w / 2, h * 0.30, w * 0.84, h * 0.34, A, '#a3241c'); text('SATURDAY NIGHT', w / 2, h * 0.60, w * 0.8, h * 0.2, P, '#1f1b18'); text('GATES 5  -  RACING 7:30', w / 2, h * 0.83, w * 0.66, h * 0.11, B, '#1f1b18') }],
    ['#234a35', (w, h) => { text('Hattie & Lon\'s', w / 2, h * 0.30, w * 0.7, h * 0.34, K, '#f2e6c2'); text('PORK CHOP ON A STICK', w / 2, h * 0.70, w * 0.88, h * 0.24, P, '#e6b03a') }],
    ['#1c2c4c', (w, h) => { text('COLD LAMP COFFEE', w / 2, h * 0.40, w * 0.9, h * 0.32, A, '#f2e6c2'); text('OPEN TILL THE LAST FEATURE', w / 2, h * 0.76, w * 0.8, h * 0.13, B, '#dd8a3a') }],
    ['#c4561f', (w, h) => { text('LAST THREAD RECAPS', w / 2, h * 0.36, w * 0.9, h * 0.34, P, '#f6ecd2', { shadow: '#3c1807' }); text('NEW - USED - PATCHED', w / 2, h * 0.74, w * 0.7, h * 0.15, B, '#1f1410') }],
  ]
  boards.forEach(([bg, fn], i) => at('board' + i, (w, h) => { fill(w, h, bg); fn(w, h); g.strokeStyle = 'rgba(25,18,10,0.7)'; g.lineWidth = 9; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(25,18,10,0.2)'; g.lineWidth = 2; for (let x = 1; x < 6; x++) { g.beginPath(); g.moveTo((w * x) / 6, 0); g.lineTo((w * x) / 6, h); g.stroke() } age(w, h, 0.25, 90) }))
  const haulers = [['#a81b14', '#efe3c4', '63J', 'HOBNAIL FEED & SEED', A], ['#123f8f', '#f2b90f', '84Q', 'LOW BRIDGE TOWING', RS], ['#e9e8e2', '#127a45', '29H', 'SOGGY OAR MARINE', P]]
  haulers.forEach(([bg, fg, num, name, font], i) => at('hauler' + i, (w, h) => {
    fill(w, h, bg); g.fillStyle = fg; g.beginPath(); g.moveTo(w * 0.60, 0); g.lineTo(w * 0.70, 0); g.lineTo(w * 0.60, h); g.lineTo(w * 0.50, h); g.fill(); g.globalAlpha = 0.6; g.beginPath(); g.moveTo(w * 0.72, 0); g.lineTo(w * 0.745, 0); g.lineTo(w * 0.645, h); g.lineTo(w * 0.62, h); g.fill(); g.globalAlpha = 1
    text(name, w * 0.27, h * 0.48, w * 0.46, h * 0.34, font, i === 2 ? '#127a45' : '#f6efdc'); text(num, w * 0.86, h * 0.47, w * 0.22, h * 0.56, 'Bowlby One', i === 2 ? '#e2571b' : fg, { line: '#14110f' })
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, h * 0.94, w, h * 0.06); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 1; x < 9; x++) g.fillRect((w * x) / 9, 0, 2, h); age(w, h, 0.35, 10)
  }))
  const scoreText = (col, dim) => (w, h) => {
    if (!dim) { fill(w, h, '#15171a'); g.strokeStyle = '#b9ae92'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); text('LAP', w * 0.17, h * 0.17, w * 0.16, h * 0.12, B, '#e9e0c6'); text('LEADERS', w * 0.64, h * 0.17, w * 0.3, h * 0.12, B, '#e9e0c6'); return }
    fill(w, h, '#000')
    const font = { 0: '757', 1: '262', 2: '717', 3: '737', 4: '571', 5: '747', 6: '477', 7: '712', 8: '777', 9: '771' }
    void font
    const seg = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' }
    const pos = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] }
    const digit = (d, x, y, s) => { for (const k of seg[d]) { const [x0, y0, x1, y1] = pos[k]; for (let i = 0; i <= 4; i++) { const px = x + (x0 + (x1 - x0) * i / 4) * s, py = y + (y0 + (y1 - y0) * i / 4) * s; const gr = g.createRadialGradient(px, py, 0, px, py, s * 0.17); gr.addColorStop(0, '#fff2d0'); gr.addColorStop(0.45, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - s * 0.2, py - s * 0.2, s * 0.4, s * 0.4) } } }
    digit(1, w * 0.06, h * 0.40, h * 0.18); digit(4, w * 0.19, h * 0.40, h * 0.18)
    ;[[0, 0, '63'], [1, 0, '29'], [2, 0, '07'], [0, 1, '41'], [1, 1, '88'], [2, 1, '15']].forEach(([cx, cy, s]) => [...s].forEach((d, i) => digit(+d, w * (0.40 + cx * 0.20 + i * 0.075), h * (0.36 + cy * 0.32), h * 0.095)))
  }
  at('score', scoreText('#ff9a2e', false)); at('scorebulbs', scoreText('#ff9a2e', true))
  at('wood', (w, h) => { for (let i = 0; i < 8; i++) { const v = 96 + rand() * 40; g.fillStyle = `rgb(${v},${v * 0.80},${v * 0.62})`; g.fillRect((i * w) / 8, 0, w / 8 + 1, h); for (let k = 0; k < 26; k++) { g.globalAlpha = 0.12; g.fillStyle = rand() > 0.5 ? '#2e2016' : '#cbb390'; g.fillRect((i * w) / 8 + rand() * (w / 8), 0, 1, h) } g.globalAlpha = 1; g.fillStyle = 'rgba(15,10,6,0.8)'; g.fillRect((i * w) / 8, 0, 2, h) } })
  at('corrugated', (w, h) => { for (let x = 0; x < w; x++) { const v = 120 + 45 * Math.sin((x / w) * Math.PI * 2 * 12); g.fillStyle = `rgb(${v},${v},${v * 0.98})`; g.fillRect(x, 0, 1, h) } for (let i = 0; i < 60; i++) { g.globalAlpha = 0.12; g.fillStyle = '#7a4a28'; g.fillRect(rand() * w, rand() * h * 0.5, 2 + rand() * 5, rand() * h) } g.globalAlpha = 1 })
  at('plank', (w, h) => { fill(w, h, '#a5a7a6'); for (let y = 0; y < h; y += 8) { g.fillStyle = y % 16 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)'; g.fillRect(0, y, w, 3) } for (let i = 0; i < 50; i++) { g.globalAlpha = 0.15; g.fillStyle = '#4d3a2a'; g.beginPath(); g.ellipse(rand() * w, rand() * h, 3 + rand() * 16, 2 + rand() * 5, 0, 0, 7); g.fill() } g.globalAlpha = 1 })
  at('siding', (w, h) => { fill(w, h, '#cfc9ba'); for (let y = 0; y < h; y += 21) { g.fillStyle = 'rgba(40,30,20,0.4)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, y + 2, w, 3) } age(w, h, 0.15, 30) })
  at('concrete', (w, h) => { fill(w, h, '#8f8a81'); for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.10; g.fillStyle = rand() > 0.5 ? '#4b463f' : '#c9c4b8'; g.beginPath(); g.arc(rand() * w, rand() * h, rand() * 4, 0, 7); g.fill() } g.globalAlpha = 1 })
  at('roofing', (w, h) => { fill(w, h, '#4c4038'); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, w, 2); for (let x = (y / 16) % 2 ? 0 : 14; x < w; x += 28) g.fillRect(x, y, 2, 16) } })
  at('stripes', (w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a3241c' : '#e4dcc8'; g.fillRect((i * w) / 8, 0, w / 8 + 1, h) } })
  at('window', (w, h) => { fill(w, h, '#e8b36a'); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#fff0cc'); s.addColorStop(1, '#b8752e'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2018'; for (let i = 0; i < 5; i++) { const x = w * (0.1 + i * 0.2) + rand() * 14; g.beginPath(); g.arc(x, h * 0.58, 13, 0, 7); g.fill(); g.fillRect(x - 24, h * 0.66, 48, h) } for (let i = 0; i <= 4; i++) g.fillRect((w * i) / 4 - 4, 0, 8, h) })
  at('name', (w, h) => { fill(w, h, '#a3241c'); g.strokeStyle = '#efe3c4'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); text('RED HOLLOW SPEEDWAY', w / 2, h / 2, w * 0.90, h * 0.52, A, '#f4ead0', { shadow: '#3a0d0a' }) })
  at('concession', (w, h) => { fill(w, h, '#e9dfc4'); text('HOT FOOD', w * 0.27, h * 0.5, w * 0.42, h * 0.5, A, '#a3241c'); text('COLD POP', w * 0.75, h * 0.5, w * 0.40, h * 0.5, A, '#1f3f6e') })
  at('tools', (w, h) => { fill(w, h, '#7d1916'); for (let i = 0; i < 4; i++) { g.fillStyle = '#5a110f'; g.fillRect(8, 6 + i * 31, w - 16, 27); g.fillStyle = '#c9c4b8'; g.fillRect(w * 0.3, 12 + i * 31, w * 0.4, 5) } })
  const sw = atlas.swatches
  Object.values(sw.list).forEach((col, i) => { g.fillStyle = col; g.fillRect(sw.origin[0] + (i % sw.cols) * sw.cell, sw.origin[1] + Math.floor(i / sw.cols) * sw.cell, sw.cell, sw.cell) })
  return c.toDataURL('image/png')
}
window.drawTrees = async () => {
  // A ring of night trees, seen as a black edge against the glow. Alpha is the shape.
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256
  const g = c.getContext('2d'), rand = rng(5)
  const blob = (x, y, r, col) => { g.fillStyle = col; for (const o of [-2048, 0, 2048]) { g.beginPath(); g.ellipse(x + o, y, r, r * (0.7 + rand() * 0.4), rand(), 0, 7); g.fill() } }
  for (let layer = 0; layer < 3; layer++) {
    const col = ['#1a1713', '#12110e', '#0b0b09'][layer]
    for (let x = 0; x < 2048; x += 16 + rand() * 26) {
      const h = (70 + rand() * 95) * (1 - layer * 0.2) * (0.75 + 0.25 * Math.sin(x * 0.012 + layer * 2))
      if (rand() < 0.22) { g.fillStyle = col; for (const o of [-2048, 0, 2048]) { g.beginPath(); g.moveTo(x + o, 256 - h * 1.25); g.lineTo(x + o + 20, 256); g.lineTo(x + o - 20, 256); g.fill() } continue }
      for (let k = 0; k < 26; k++) { const f = rand(); blob(x + (rand() - 0.5) * 58 * (1 - f * 0.4), 256 - h * (0.35 + 0.65 * f), 5 + rand() * 13, col) }
      g.fillStyle = col; g.fillRect(x - 24, 256 - h * 0.5, 48, h)
    }
  }
  g.fillStyle = '#0b0b09'; g.fillRect(0, 222, 2048, 40)
  return c.toDataURL('image/png')
}
window.drawFence = async () => {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'); g.lineWidth = 5.5; g.strokeStyle = '#b9bcbb'; g.lineCap = 'round'
  for (let i = -8; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); for (let k = 0; k <= 8; k++) g.lineTo(i * 32 + (k % 2 ? 16 : 0), k * 32); g.stroke(); g.beginPath(); g.moveTo(i * 32 + 16, 0); for (let k = 0; k <= 8; k++) g.lineTo(i * 32 + (k % 2 ? 0 : 16), k * 32); g.stroke() }
  return c.toDataURL('image/png')
}
