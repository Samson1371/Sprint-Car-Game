// Draws the three paint schemes onto the atlas described by ../atlas.json. Runs in a browser page (see render.mjs).
// Every number, name and sponsor here is made up.
const SCHEMES = [
  {
    num: '63J', base: '#a81b14', second: '#efe3c4', dark: '#171311', pin: '#d9a441', numFill: '#efe3c4', numLine: '#171311',
    style: 'scallop', frame: '#171311', accent: '#efe3c4', suit: '#e9dfc8', suit2: '#a3161a', suitText: '#171311', belt: '#24242a', cover: '#efe3c4', coverMark: '#a3161a', helmetBase: '#efe3c4',
    main: ['HOBNAIL', 'FEED & SEED'], mainFont: 'Alfa Slab One', script: "Dorrit's Noon Plate", small: ['CROOKED BEAD WELDING', 'WEEPING SEAL HYDRAULICS', 'LOPSIDED SAND & STONE', 'FOURTH LUG TIRE'],
    hood: 'HOBNAIL', wingBack: 'HOBNAIL FEED & SEED',
  },
  {
    num: '84Q', base: '#123f8f', second: '#f2b90f', dark: '#0b1226', pin: '#ffffff', numFill: '#f2b90f', numLine: '#0b1226',
    style: 'slash', frame: '#d9d9d4', accent: '#f2b90f', suit: '#2a62c4', suit2: '#f2b90f', suitText: '#f3efe2', belt: '#e6e4dc', cover: '#f2b90f', coverMark: '#0b1226', helmetBase: '#123f8f',
    main: ['LOW BRIDGE', 'TOWING'], mainFont: 'Racing Sans One', script: 'Nettie & Sons', small: ['BENT SPINDLE MACHINE CO.', 'THE GRAVEL SPOON', 'LEANING POST FENCE', 'SLOW CURE CONCRETE'],
    hood: 'LOW BRIDGE', wingBack: 'LOW BRIDGE TOWING',
  },
  {
    num: '29H', base: '#e9e8e2', second: '#127a45', dark: '#111412', pin: '#e2571b', numFill: '#e2571b', numLine: '#111412',
    style: 'swoop', frame: '#127a45', accent: '#127a45', suit: '#e2571b', suit2: '#f3efe2', suitText: '#111412', belt: '#1c1d1f', cover: '#e2571b', coverMark: '#111412', helmetBase: '#111412',
    main: ['SOGGY OAR', 'MARINE'], mainFont: 'Passion One', script: 'Lumpy Loaf Bakery', small: ['LOOSE NEUTRAL ELECTRIC', 'BLUE WHISTLE PROPANE', 'WRONG BOLT AUTO PARTS', 'WARPED PLANK LUMBER'],
    hood: 'SOGGY OAR', wingBack: 'SOGGY OAR MARINE',
  },
  {
    num: '5B', base: '#2e4628', second: '#6e5234', dark: '#141513', pin: '#a68a5b', numFill: '#c9b382', numLine: '#141513',
    style: 'chevron', frame: '#141513', accent: '#6e5234', suit: '#2e4628', suit2: '#6e5234', suitText: '#e4d9be', belt: '#141513', cover: '#6e5234', coverMark: '#141513', helmetBase: '#141513',
    main: ['IRON RIDGE', 'SURPLUS'], mainFont: 'Alfa Slab One', script: 'Bunker Hill Diesel', small: ['MUD DOG DRIVELINES', 'COYOTE RIDGE EXCAVATING', 'OUTPOST WELDING', 'HEAVY TREAD TIRE'],
    hood: 'IRON RIDGE', wingBack: 'IRON RIDGE SURPLUS',
  },
]

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function draw(canvas, atlas, S, seed) {
  const g = canvas.getContext('2d')
  const R = atlas.rects
  const rand = rng(seed)
  g.fillStyle = S.base
  g.fillRect(0, 0, canvas.width, canvas.height)

  // Seen from close by, so they get more of the sheet than the size they are drawn at.
  const DRAWN = { sb_in: [456, 190], gauges: [250, 120] }
  function inRect(name, fn) {
    const [x, y, w, h] = R[name], [dw, dh] = DRAWN[name] ?? [w, h]
    g.save()
    g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip()
    g.translate(x, y)
    g.scale(w / dw, h / dh)
    fn(dw, dh)
    g.restore()
  }
  function poly(pts, fill) {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill()
  }
  // Text fitted into a box, centred, with outline and hard drop shadow like cut vinyl.
  function text(str, cx, cy, maxW, maxH, o = {}) {
    const font = o.font || 'Barlow Condensed'
    const skew = o.skew ?? 0
    g.save()
    g.translate(cx, cy)
    if (o.rot) g.rotate(o.rot)
    g.transform(1, 0, -skew, 1, 0, 0)
    g.font = `${o.weight || 400} 100px "${font}"`
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    const m = g.measureText(str)
    const tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    const sx0 = maxW / tw, sy0 = maxH / th
    const s = Math.min(sx0, sy0)
    g.scale(Math.min(sx0, s * (o.stretch || 1)), s)
    const ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    g.lineJoin = 'round'; g.miterLimit = 2
    if (o.shadow) { g.fillStyle = o.shadow; g.strokeStyle = o.shadow; g.lineWidth = (o.line || 0) * 2; if (o.line) g.strokeText(str, ox + 5, oy + 6); g.fillText(str, ox + 5, oy + 6) }
    if (o.outer) { g.strokeStyle = o.outer; g.lineWidth = (o.line || 6) * 3.6; g.strokeText(str, ox, oy) }
    if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = (o.line || 6) * 2; g.strokeText(str, ox, oy) }
    g.fillStyle = o.fill || '#fff'
    g.fillText(str, ox, oy)
    g.restore()
  }
  const number = (cx, cy, w, h, o = {}) => text(S.num, cx, cy, w, h, { font: S.numFont || 'Bowlby One', fill: S.numFill, stroke: S.numLine, outer: o.halo || S.pin, shadow: S.dark, line: 5, skew: o.skew ?? 0.14, ...o })

  // Background sweep. f = 0 at the nose, 1 at the tail. dir = 1 when the nose is on the left.
  function field(w, h, dir, k = 1) {
    g.save()
    if (dir < 0) { g.translate(w, 0); g.scale(-1, 1) }
    g.fillStyle = S.base; g.fillRect(-2, -2, w + 4, h + 4)
    if (S.style === 'scallop') {
      const n = 3
      for (let i = 0; i < n; i++) {
        const y0 = h * (i / n), y1 = h * ((i + 1) / n), ym = (y0 + y1) / 2, tip = w * (0.62 + 0.13 * (i % 2 ? 1 : 0)) * k
        for (const [grow, col] of [[7, S.pin], [3, S.dark], [0, S.second]]) {
          g.beginPath(); g.moveTo(-4, y0 + 4 - grow); g.quadraticCurveTo(tip * 0.55, y0 + 8 - grow, tip + grow * 5, ym); g.quadraticCurveTo(tip * 0.55, y1 - 8 + grow, -4, y1 - 4 + grow); g.closePath(); g.fillStyle = col; g.fill()
        }
      }
    } else if (S.style === 'slash') {
      const sl = h * 0.55
      const bar = (a, b, c) => poly([[w * a + sl, -2], [w * b + sl, -2], [w * b - sl, h + 2], [w * a - sl, h + 2]], c)
      bar(0.70, 1.6, S.dark); bar(0.66, 0.70, S.pin); bar(0.56, 0.645, S.second); bar(0.50, 0.535, S.second); bar(0.462, 0.482, S.second)
      // checks fading toward the nose
      const c = h / 7
      for (let r = 0; r < 7; r++) for (let q = 0; q < 9; q++) if ((r + q) % 2 && rand() > q / 9) { g.fillStyle = S.dark; g.globalAlpha = 0.55; g.fillRect(q * c, r * c, c + 0.5, c + 0.5) }
      g.globalAlpha = 1
    } else if (S.style === 'chevron') {
      // Bold tactical military brown & black chevrons cutting across olive green with khaki pinstripes
      const chev = (x0, x1, col) => poly([
        [w * x0, -2], [w * x1, -2], [w * (x1 + 0.14), h * 0.5], [w * x1, h + 2],
        [w * x0, h + 2], [w * (x0 + 0.14), h * 0.5],
      ], col)
      chev(0.62, 1.45, S.dark)
      chev(0.585, 0.62, S.pin)
      chev(0.36, 0.57, S.second)
      chev(0.335, 0.36, S.dark)
      chev(0.295, 0.32, S.pin)
      poly([[-2, h * 0.74], [w * 0.52, h * 0.74], [w * 0.44, h + 2], [-2, h + 2]], S.dark)
      poly([[-2, h * 0.72], [w * 0.53, h * 0.72], [w * 0.52, h * 0.745], [-2, h * 0.745]], S.pin)
    } else {
      const wave = (o, col) => { g.beginPath(); g.moveTo(-4, h * (0.70 + o)); g.bezierCurveTo(w * 0.30, h * (1.12 + o), w * 0.52, h * (0.66 + o), w * 0.70, h * (0.28 + o)); g.quadraticCurveTo(w * 0.80, h * (0.05 + o), w + 4, h * (-0.10 + o)); g.lineTo(w + 4, h + 9); g.lineTo(-4, h + 9); g.closePath(); g.fillStyle = col; g.fill() }
      wave(-0.055, S.pin); wave(0, S.base); wave(0.03, S.second); wave(0.34, S.dark)
    }
    g.restore()
  }
  const nameCol = S.style === 'slash' ? '#ffffff' : S.style === 'swoop' ? S.dark : S.style === 'chevron' ? '#e4d9be' : '#fff4d8'
  const nameLine = S.style === 'swoop' ? S.base : S.dark
  function sponsor(cx, cy, w, h, o = {}) {
    const [a, b] = S.main
    const col = { fill: o.fill || nameCol, stroke: o.stroke || nameLine, line: o.line ?? 7, font: S.mainFont, skew: S.style === 'slash' ? 0.12 : 0, weight: S.mainFont === 'Passion One' ? 900 : 400 }
    text(a, cx, cy - h * 0.20, w, h * 0.56, { ...col, stretch: 1.25 })
    text(b, cx, cy + h * 0.32, w * 0.86, h * 0.30, { ...col, stretch: 1.4, fill: o.fill2 || col.fill })
  }

  inRect('foil_top', (w, h) => {
    g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); field(h, w, -1); g.restore()
    poly([[0, h * 0.80], [w, h * 0.80], [w, h + 4], [0, h + 4]], S.dark)
    poly([[0, h * 0.785], [w, h * 0.785], [w, h * 0.80], [0, h * 0.80]], S.pin)
    number(w / 2, h * 0.44, w * 0.80, h * 0.46, { skew: 0.08 })
    text(S.wingBack, w / 2, h * 0.895, w * 0.88, h * 0.10, { font: S.mainFont, fill: S.style === 'swoop' ? S.base : S.style === 'chevron' ? S.numFill : S.second, weight: S.mainFont === 'Passion One' ? 900 : 400 })
  })
  inRect('foil_under', (w, h) => { g.fillStyle = S.style === 'swoop' ? '#c9c8c2' : S.base; g.fillRect(-2, -2, w + 4, h + 4) })
  for (const [r, dir] of [['sb_l', 1], ['sb_r', -1]]) {
    inRect(r, (w, h) => {
      field(w, h, dir)
      const at = (f) => (dir > 0 ? f * w : (1 - f) * w)
      const sk = 0.12
      if (S.style === 'scallop') { sponsor(at(0.36), h * 0.48, w * 0.50, h * 0.52); number(at(0.80), h * 0.42, w * 0.33, h * 0.56, { skew: sk }) }
      if (S.style === 'slash') { sponsor(at(0.27), h * 0.46, w * 0.44, h * 0.52, { fill2: S.second }); number(at(0.83), h * 0.44, w * 0.28, h * 0.62, { skew: sk, halo: '#ffffff' }) }
      if (S.style === 'swoop') { sponsor(at(0.36), h * 0.36, w * 0.52, h * 0.46); number(at(0.82), h * 0.52, w * 0.32, h * 0.58, { skew: sk, halo: '#e9e8e2' }) }
      if (S.style === 'chevron') { sponsor(at(0.34), h * 0.44, w * 0.48, h * 0.48, { fill2: S.pin }); number(at(0.81), h * 0.44, w * 0.30, h * 0.60, { skew: sk, halo: S.pin }) }
      text(S.small[0], at(0.80), h * 0.86, w * 0.24, h * 0.065, { font: 'Barlow Condensed', weight: 700, fill: '#ffffff', stroke: S.dark, line: 6 })
      text(S.small[2], at(0.42), h * 0.91, w * 0.28, h * 0.06, { font: 'Barlow Condensed', weight: 700, fill: '#ffffff', stroke: S.dark, line: 6 })
    })
  }
  inRect('sb_in', (w, h) => { g.fillStyle = S.style === 'swoop' ? '#d8d7d0' : S.base; g.fillRect(-2, -2, w + 4, h + 4); text(S.main.join(' '), w / 2, h * 0.68, w * 0.72, h * 0.20, { font: S.mainFont, fill: S.second, weight: S.mainFont === 'Passion One' ? 900 : 400 }) })

  inRect('hood', (w, h) => {
    g.save(); g.rotate(Math.PI / 2); g.translate(0, -w); field(h, w, 1, 1.05); g.restore()
    // nose block and number ahead of the injectors
    text(S.hood, w / 2, h * 0.445, w * 0.42, h * 0.05, { font: S.mainFont, fill: nameCol, stroke: nameLine, line: 5, weight: S.mainFont === 'Passion One' ? 900 : 400, stretch: 1.3 })
    number(w / 2, h * 0.335, w * 0.40, h * 0.13, { skew: 0.08 })
    text(S.script, w / 2, h * 0.93, w * 0.42, h * 0.05, { font: 'Kaushan Script', fill: S.style === 'swoop' ? '#ffffff' : S.second })
  })
  inRect('fw_top', (w, h) => {
    g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); field(h, w, -1); g.restore()
    poly([[0, h * 0.70], [w, h * 0.70], [w, h + 4], [0, h + 4]], S.dark)
    // Reads from the front of the car.
    number(w / 2, h * 0.41, w * 0.5, h * 0.46, { skew: 0.08, rot: Math.PI })
    text(S.small[1], w / 2, h * 0.85, w * 0.80, h * 0.12, { rot: Math.PI, font: 'Barlow Condensed', weight: 700, fill: S.style === 'swoop' ? S.base : S.second })
  })
  // The boards are cut away in an arch over the tires, up to 0.43 of their height, so the whole name sits above that.
  for (const [r, dir] of [['fsb_l', 1], ['fsb_r', -1]]) inRect(r, (w, h) => { field(w, h, dir, 0.8); text(S.script, w * 0.5, h * 0.245, w * 0.76, h * 0.25, { font: 'Kaushan Script', fill: nameCol, stroke: nameLine, line: 6 }) })
  for (const [r, dir] of [['panel_l', 1], ['panel_r', -1]]) {
    inRect(r, (w, h) => {
      field(w, h, dir, 0.9)
      const at = (f) => (dir > 0 ? f * w : (1 - f) * w)
      text(S.script, at(0.46), h * 0.50, w * 0.60, h * 0.22, { font: 'Kaushan Script', fill: nameCol, stroke: nameLine, line: 6 })
      text(S.small[3], at(0.44), h * 0.70, w * 0.40, h * 0.085, { font: 'Barlow Condensed', weight: 700, fill: nameCol, stroke: nameLine, line: 5 })
      text(S.small[0], at(0.46), h * 0.84, w * 0.40, h * 0.075, { font: 'Barlow Condensed', weight: 700, fill: S.style === 'swoop' ? '#ffffff' : nameCol, stroke: S.style === 'swoop' ? S.dark : nameLine, line: 5 })
    })
  }
  for (const [r, dir] of [['tank_l', 1], ['tank_r', -1]]) {
    inRect(r, (w, h) => {
      g.save(); field(w, h, dir, 0.8); g.restore()
      number(w * (dir > 0 ? 0.46 : 0.54), h * 0.50, w * 0.72, h * 0.50, { skew: 0.12 })
      text(S.small[2], w * (dir > 0 ? 0.42 : 0.58), h * 0.86, w * 0.5, h * 0.06, { font: 'Barlow Condensed', weight: 700, fill: '#ffffff', stroke: S.dark, line: 4 })
    })
  }
  inRect('tank_top', (w, h) => { g.fillStyle = S.style === 'swoop' ? S.second : S.base; g.fillRect(-2, -2, w + 4, h + 4); poly([[w * 0.40, 0], [w * 0.60, 0], [w * 0.60, h], [w * 0.40, h]], S.style === 'swoop' ? S.dark : S.second) })
  inRect('chest', (w, h) => {
    g.fillStyle = S.suit; g.fillRect(-2, -2, w + 4, h + 4)
    poly([[0, h * 0.10], [w, h * 0.10], [w, h * 0.20], [0, h * 0.20]], S.suit2)
    text(S.main[0], w / 2, h * 0.36, w * 0.5, h * 0.10, { font: S.mainFont, fill: S.suitText, weight: S.mainFont === 'Passion One' ? 900 : 400 })
    text(S.small[1], w / 2, h * 0.62, w * 0.5, h * 0.06, { font: 'Barlow Condensed', weight: 700, fill: S.suitText })
  })
  inRect('helmet', (w, h) => {
    // Unwrapped all the way round: the middle is the face.
    g.fillStyle = S.helmetBase; g.fillRect(-2, -2, w + 4, h + 4)
    const col = S.helmetBase === S.second ? S.base : S.second
    for (const sx of [1, -1]) {
      g.save(); g.translate(w / 2, 0); g.scale(sx, 1)
      poly([[w * 0.16, h * 0.30], [w * 0.52, h * 0.10], [w * 0.52, h * 0.28], [w * 0.24, h * 0.44]], col)
      poly([[w * 0.16, h * 0.62], [w * 0.52, h * 0.40], [w * 0.52, h * 0.52], [w * 0.2, h * 0.70]], S.pin)
      poly([[0, h * 0.64], [w * 0.14, h * 0.62], [w * 0.10, h * 0.80], [0, h * 0.80]], col)
      poly([[w * 0.035, 0], [w * 0.075, 0], [w * 0.055, h * 0.36], [w * 0.02, h * 0.36]], col)
      g.restore()
    }
    text(S.num, w * 0.25, h * 0.60, w * 0.10, h * 0.13, { font: 'Bowlby One', fill: S.numFill, stroke: S.dark, line: 5 })
    text(S.num, w * 0.75, h * 0.60, w * 0.10, h * 0.13, { font: 'Bowlby One', fill: S.numFill, stroke: S.dark, line: 5 })
  })
  for (const r of ['cover_rear', 'cover_front']) {
    inRect(r, (w, h) => {
      g.fillStyle = S.cover; g.fillRect(-2, -2, w + 4, h + 4)
      g.strokeStyle = S.coverMark; g.lineWidth = w * 0.05; g.beginPath(); g.arc(w / 2, h / 2, w * 0.40, 0, 7); g.stroke()
      if (r === 'cover_rear') { g.fillStyle = S.coverMark; for (let i = 0; i < 6; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate((i * Math.PI) / 3); poly([[w * 0.10, -w * 0.03], [w * 0.36, -w * 0.10], [w * 0.36, w * 0.02]], S.coverMark); g.restore() } }
      g.fillStyle = S.coverMark; g.beginPath(); g.arc(w / 2, h / 2, w * 0.10, 0, 7); g.fill()
    })
  }
  inRect('gauges', (w, h) => {
    g.fillStyle = '#15161a'; g.fillRect(-2, -2, w + 4, h + 4)
    for (const [fx, lab, ang] of [[0.26, 'OIL', -0.5], [0.55, 'WATER', 0.4], [0.80, 'FUEL', -0.1]]) {
      const x = 0, y = 0, r = h * 0.235
      g.save(); g.translate(w * fx, h * 0.485); g.scale(0.655, 1)   // the dash is wider than this picture
      g.fillStyle = '#efece0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
      g.strokeStyle = '#111'; g.lineWidth = 2
      for (let i = 0; i <= 8; i++) { const a = 2.4 + (i / 8) * 4.6; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.lineTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); g.stroke() }
      g.strokeStyle = '#b01515'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(ang) * r * 0.8, y - Math.cos(ang) * r * 0.8); g.stroke()
      text(lab, x, y + r * 0.5, r * 0.8, r * 0.28, { font: 'Barlow Condensed', weight: 700, fill: '#111' })
      g.restore()
    }
  })

  // Rivet rows on the sheet aluminium. Each has a lit side and a shaded side.
  const rivets = (name, rows) => inRect(name, (w, h) => {
    for (const [x0, y0, x1, y1] of rows) {
      const n = Math.round(Math.hypot((x1 - x0) * w, (y1 - y0) * h) / 17)
      g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 * w, y0 * h); g.lineTo(x1 * w, y1 * h); g.stroke()
      for (let i = 0; i <= n; i++) {
        const x = (x0 + ((x1 - x0) * i) / n) * w, y = (y0 + ((y1 - y0) * i) / n) * h
        g.fillStyle = 'rgba(0,0,0,0.42)'; g.beginPath(); g.arc(x + 0.7, y + 0.8, 2.1, 0, 7); g.fill()
        g.fillStyle = 'rgba(200,197,188,0.75)'; g.beginPath(); g.arc(x, y, 1.45, 0, 7); g.fill()
      }
    }
  })
  const frameRows = (m, q) => [[m, q, 1 - m, q], [m, 1 - q, 1 - m, 1 - q], [m, q, m, 1 - q], [1 - m, q, 1 - m, 1 - q]]
  rivets('foil_top', [...frameRows(0.02, 0.10), [0.02, 0.36, 0.98, 0.36], [0.02, 0.68, 0.98, 0.68], [0.34, 0.10, 0.34, 0.98], [0.66, 0.10, 0.66, 0.98]])
  rivets('foil_under', [...frameRows(0.04, 0.06), [0.5, 0.06, 0.5, 0.94]])
  for (const r of ['sb_l', 'sb_r']) rivets(r, [...frameRows(0.014, 0.034), [0.014, 0.33, 0.986, 0.33]])
  rivets('sb_in', [...frameRows(0.02, 0.05), [0.02, 0.33, 0.98, 0.33]])
  rivets('fw_top', [...frameRows(0.03, 0.10), [0.5, 0.10, 0.5, 0.95]])
  for (const r of ['fsb_l', 'fsb_r']) rivets(r, frameRows(0.035, 0.07))
  for (const r of ['panel_l', 'panel_r']) rivets(r, [[0.02, 0.92, 0.98, 0.92]])

  // Wear: stone chips, thick toward the nose, and long light scuffs along the car.
  const wear = (name, noseAt, count) => inRect(name, (w, h) => {
    for (let i = 0; i < count * 0.6; i++) {
      const f = Math.pow(rand(), 2.2)
      const [x, y] = noseAt === 'left' ? [f * w, rand() * h] : noseAt === 'right' ? [(1 - f) * w, rand() * h] : [rand() * w, f * h]
      const r = 0.5 + rand() * rand() * 1.5
      g.globalAlpha = 0.35 + rand() * 0.5
      g.fillStyle = rand() > 0.35 ? '#c3c0b8' : '#4a4643'
      g.beginPath(); g.ellipse(x, y, r * (1 + rand()), r, rand() * 3, 0, 7); g.fill()
    }
    for (let i = 0; i < count / 4; i++) {
      const x = rand() * w, y = rand() * h, len = 20 + rand() * 130, up = noseAt === 'top'
      g.globalAlpha = 0.05 + rand() * 0.16
      g.strokeStyle = rand() > 0.4 ? '#e8e2d2' : '#241f1c'; g.lineWidth = 0.6 + rand() * 1.6
      g.beginPath(); g.moveTo(x, y); up ? g.lineTo(x + (rand() - 0.5) * 14, y + len) : g.lineTo(x + len, y + (rand() - 0.5) * 14); g.stroke()
    }
    g.globalAlpha = 1
  })
  wear('foil_top', 'top', 260); wear('sb_l', 'left', 520); wear('sb_r', 'right', 700); wear('hood', 'top', 420); wear('fw_top', 'top', 300)
  wear('fsb_l', 'left', 160); wear('fsb_r', 'right', 220); wear('panel_l', 'left', 260); wear('panel_r', 'right', 380); wear('tank_l', 'left', 200); wear('tank_r', 'right', 280)
  wear('cover_rear', 'top', 140); wear('cover_front', 'top', 160)

  // Plain materials.
  const sw = atlas.swatches
  const colours = {
    paint: S.base, paint_in: S.style === 'swoop' ? '#cfcec7' : S.base, frame: S.frame, accent: S.accent, alu: '#c9cacb', alu_dull: '#9a9b9b', chrome: '#e6e6e6', steel: '#8d8c89', mag: '#6f6e68',
    black: '#17171a', rubber: '#191818', header: '#8f7a63', header_blue: '#5d6488', header_straw: '#a98a4e', blockiron: '#8c8d8e', head: '#a3a4a5', valvecover: '#4c4d51', hose: '#1a1b20', suit: S.suit, suit2: S.suit2, glove: '#1b1a1c',
    belt: S.belt, visor: '#1b1408', anod_red: '#b3261f', anod_blue: '#2350b0', wheel: '#e9eaec', beadlock: '#dfe0e2', bolt: '#e2e2e2', seat: '#1d1d20',
    mesh: '#25272a', gold: '#c39a3a', tread: '#23201e', shoe: '#1c1b1d', cable: '#1d1e22',
  }
  Object.keys(sw.list).forEach((n, i) => {
    const x = sw.origin[0] + (i % sw.cols) * sw.cell, y = sw.origin[1] + Math.floor(i / sw.cols) * sw.cell
    if (!colours[n]) throw new Error('no colour for ' + n)
    g.fillStyle = colours[n]; g.fillRect(x, y, sw.cell, sw.cell)
  })
}
window.drawLivery = async (atlas, index) => {
  await document.fonts.ready
  const c = document.createElement('canvas')
  c.width = c.height = atlas.size
  draw(c, atlas, SCHEMES[index], 100 + index)
  return c.toDataURL('image/png')
}
