// Paints the skin of the marker tires, all from random numbers: white paint chipped down to rubber above, bare old rubber below.
// Across: along the tread. Down: the tire's outline, from inside the rim over the sidewall and shoulder to the middle of the tread;
// the lower half is mirrored, so the two treads meet. The rubber is drawn pale, because the model's own shading darkens it.
window.TIRE = { inside: -0.07, shoulder: 0.357, middle: 0.667 }      // metres along the outline from the rim edge. Matches track/infield.py
window.drawTires = (g, w, h, rand) => {
  const { inside, shoulder, middle } = window.TIRE, LONG = 1.25       // metres of tread in one length of the picture
  const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  const table = Float32Array.from({ length: 4096 }, rand)
  const dot = (x, y) => table[(Math.imul(x, 73) + Math.imul(y, 1571)) & 4095]
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
    return (dot(i, j) * (1 - u) + dot(i + 1, j) * u) * (1 - v) + (dot(i, j + 1) * (1 - u) + dot(i + 1, j + 1) * u) * v
  }
  const cloud = (x, y) => 0.5 * noise(x, y) + 0.27 * noise(x * 2.1 + 9, y * 2.1) + 0.15 * noise(x * 4.3, y * 4.3 + 5) + 0.08 * noise(x * 8.9 + 3, y * 8.9)
  // Grooves run evenly round the tire: [place, half width]. The wide one is cut into the model too.
  const GROOVES = [[0.392, 0.005], [0.440, 0.005], [0.520, 0.021], [0.612, 0.005]]
  const picture = g.createImageData(w, h), half = h / 2
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const white = y < half, down = Math.min(white ? y : h - 1 - y, half - 3)
    const p = inside + ((middle - inside) * down) / (half - 3), q = (x / w) * LONG + (white ? 0 : 40)
    const groove = Math.max(...GROOVES.map(([at, wide]) => 1 - smooth(wide * 0.7, wide * 1.3 + 0.002, Math.abs(p - at))))
    const blotch = cloud(q * 9, p * 9 + 30), fine = noise(q * 150, p * 150)
    const rubber = 0.80 + 0.42 * (blotch - 0.5) + 0.10 * (fine - 0.5)
    let colour
    if (white) {
      let paint = mix([232, 228, 217], [176, 167, 150], 0.75 * smooth(0.46, 0.74, blotch))
      paint = paint.map((v) => v * (0.97 + 0.06 * fine))
      // Paint goes first at the rim and the shoulder: small sharp chips, with thin gray paint round them. The rest stays white.
      const edge = 0.36 * (1 - smooth(0.0, 0.03, p)) + 0.15 * Math.exp(-(((p - shoulder - 0.01) / 0.034) ** 2)) + 0.05 * smooth(0.40, 0.44, p)
      const worn = 0.62 * cloud(q * 34, p * 34) + 0.38 * cloud(q * 11 + 3, p * 11) + edge
      const thin = 0.50 * smooth(0.60, 0.68, worn), bare = smooth(0.685, 0.705, worn)
      paint = mix(paint, [128, 122, 113], thin).map((v) => v * (1 - 0.45 * groove))
      colour = mix(paint, [84, 79, 74].map((v) => v * rubber), p < 0 ? 1 : bare)
    } else {
      const chalk = smooth(0.52, 0.72, cloud(q * 13 + 7, p * 13))
      colour = [186, 181, 174].map((v) => v * (rubber + 0.20 * chalk) * (1 - 0.55 * groove))
    }
    picture.data.set([...colour, 255], (y * w + x) * 4)
  }
  const sheet = document.createElement('canvas'); sheet.width = w; sheet.height = h
  sheet.getContext('2d').putImageData(picture, 0, 0)
  g.drawImage(sheet, 0, 0)
  // Small scuffs, every which way.
  g.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const x = rand() * w, white = i % 2, y = white ? 16 + rand() * (half - 26) : half + 10 + rand() * (half - 26), a = rand() * 6.3, long = 2 + rand() * 9, bend = (rand() - 0.5) * 5
    g.globalAlpha = 0.15 + rand() * 0.35; g.strokeStyle = white ? '#6a635b' : '#f2ede2'; g.lineWidth = 0.6 + rand() * 1.1
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * long * 0.5 - Math.sin(a) * bend, y + Math.sin(a) * long * 0.5 + Math.cos(a) * bend, x + Math.cos(a) * long, y + Math.sin(a) * long); g.stroke()
  }
  g.globalAlpha = 1
}
