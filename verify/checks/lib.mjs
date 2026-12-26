// Shared helpers for the Verifier's checks. Tools live outside the game: see README.md.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export const HOME = path.resolve(process.env.VERIFIER_HOME ?? 'C:/Users/bradl/band/sprint-scratch/verifier')
export const tools = createRequire(path.join(HOME, 'package.json'))
export const PORT = 4175
export const BASE = '/Sprint-Car-Game/'
export const SIZE = { width: 1280, height: 720 }
export const SOFTWARE_GPU = /swiftshader|llvmpipe|basic render|software/i
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export function args() {
  const out = {}
  for (const item of process.argv.slice(2)) {
    const match = /^--([\w-]+)(?:=(.*))?$/.exec(item)
    if (!match) throw new Error(`Unknown argument: ${item}`)
    out[match[1]] = match[2] ?? true
  }
  return out
}

/** Collects results. PASS and FAIL decide the exit code; LOOK needs my eyes; INFO is only reported. */
export function report(name, options) {
  const dir = path.resolve(options.out ?? path.join(HOME, 'out', 'latest'))
  fs.mkdirSync(dir, { recursive: true })
  const rows = []
  const add = (result, ac, what, got = '') => {
    rows.push({ ac, result, what, got: typeof got === 'string' ? got : JSON.stringify(got) })
    console.log(`${result.padEnd(4)} ${ac.padEnd(8)} ${what}${got === '' ? '' : ' | ' + rows.at(-1).got}`)
  }
  return {
    dir,
    check: (ac, what, ok, got) => (add(ok ? 'PASS' : 'FAIL', ac, what, got), Boolean(ok)),
    look: (ac, what, got) => add('LOOK', ac, what, got),
    info: (ac, what, got) => add('INFO', ac, what, got),
    file: file => path.join(dir, `${name}-${file}`),
    save(extra) {
      const failures = rows.filter(row => row.result === 'FAIL').length
      fs.writeFileSync(path.join(dir, `${name}.json`),
        JSON.stringify({ name, time: new Date().toISOString(), failures, rows, extra }, null, 2) + '\n')
      console.log(`\n${name}: ${rows.length} rows, ${failures} FAIL. Evidence: ${dir}`)
      process.exitCode = failures ? 1 : 0
    },
  }
}

const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css',
  json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
  ico: 'image/x-icon', glb: 'model/gltf-binary', wasm: 'application/wasm', woff2: 'font/woff2',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'video/webm',
}

/** The real path with exact letter case. GitHub Pages is case-sensitive; Windows is not. */
function exactFile(root, relative) {
  let current = root
  for (const part of relative.split('/').filter(Boolean)) {
    if (!fs.statSync(current).isDirectory() || !fs.readdirSync(current).includes(part)) return null
    current = path.join(current, part)
  }
  if (fs.statSync(current).isDirectory()) current = path.join(current, 'index.html')
  return fs.existsSync(current) ? current : null
}

/** Serves a build from /Sprint-Car-Game/ only, like GitHub Pages. Runs inside this process. */
export async function serve(dist) {
  const root = path.resolve(dist)
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error(`No index.html in ${root}`)
  const missing = []
  const server = createServer((request, response) => {
    const url = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const file = url.startsWith(BASE) && !url.includes('..') ? exactFile(root, url.slice(BASE.length)) : null
    if (!file) {
      missing.push(url)
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found')
      return
    }
    const type = TYPES[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream'
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(fs.readFileSync(file))
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(PORT, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${PORT}${BASE}`, missing,
    close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }),
  }
}

/** Starts the installed Chrome with a visible window and logs the exact PID. */
export async function launch() {
  const { chromium } = tools('playwright-core')
  const server = await chromium.launchServer({ channel: 'chrome', headless: false, args: ['--window-size=1320,860'] })
  const pid = server.process().pid
  fs.appendFileSync(path.join(HOME, 'pids.log'), `${new Date().toISOString()} start chrome ${pid}\n`)
  console.log(`Chrome PID ${pid}`)
  const browser = await chromium.connect(server.wsEndpoint())
  return {
    browser, pid,
    async close() {
      await browser.close().catch(() => {})
      await server.close()
      fs.appendFileSync(path.join(HOME, 'pids.log'), `${new Date().toISOString()} stop chrome ${pid}\n`)
    },
  }
}

/** A fresh browser profile with every error recorded from the first moment. */
export async function openPage(browser, url, { probe = true, init = [], ...context } = {}) {
  const ctx = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, ...context })
  const page = await ctx.newPage()
  const origin = new URL(url).origin
  const log = { problems: [], requests: [], outside: [], warnings: [] }
  page.on('console', message => {
    if (message.type() === 'error') log.problems.push(`console: ${message.text()} @ ${message.location().url}`)
    if (message.type() === 'warning') log.warnings.push(message.text())
  })
  page.on('pageerror', error => log.problems.push(`page error: ${error.message}`))
  page.on('crash', () => log.problems.push('page crashed'))
  page.on('requestfailed', request => {
    // Leaving the page cancels loads that were still running; that is not a broken file.
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') log.problems.push(`request failed: ${request.url()} ${request.failure()?.errorText}`)
  })
  page.on('response', response => { if (response.status() >= 400) log.problems.push(`HTTP ${response.status()}: ${response.url()}`) })
  ctx.on('request', request => {
    log.requests.push(request.url())
    if (/^(https?|wss?):/.test(request.url()) && new URL(request.url()).origin !== origin) log.outside.push(request.url())
  })
  page.on('websocket', socket => log.outside.push(socket.url()))
  if (probe) await page.addInitScript({ path: path.join(import.meta.dirname, 'probe.js') })
  for (const script of init) await page.addInitScript(script)
  await page.goto(url)
  await ready(page)
  return { ctx, page, log, close: () => ctx.close() }
}

export const ready = page => page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 90_000 })

export const state = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__game.state)))

/** Waits for a state change. Returns whether it came, never throws. */
export async function until(page, wanted, timeout = 1500) {
  return page.waitForFunction(want => Object.entries(want).every(([key, value]) => window.__game.state[key] === value),
    wanted, { timeout }).then(() => true, () => false)
}

/** True if the shown id contains the start of the commit's name, at least 5 characters of it. */
export const isBuildOf = (id, sha) => (String(id).match(/[0-9a-f]{5,40}/g) ?? []).some(part => String(sha).startsWith(part))

export const VIEWS = [
  { name: 'menu', screen: 'menu' }, { name: 'garage', screen: 'garage' },
  { name: 'grandstand', screen: 'track', camera: 'grandstand' }, { name: 'turn', screen: 'track', camera: 'turn' },
  { name: 'helmet', screen: 'track', camera: 'helmet' }, { name: 'settings', screen: 'settings' },
]

export async function show(page, view) {
  await page.evaluate(({ screen, camera }) => {
    window.__game.goto(screen)
    if (camera) window.__game.setCamera(camera)
  }, view)
  const { name, ...wanted } = view
  return until(page, wanted, 5000)
}

export async function picture(page, file) {
  const { PNG } = tools('pngjs')
  return PNG.sync.read(await page.screenshot({ path: file }))
}

/** Share of pixels that differ clearly, 0 to 1. */
export function difference(a, b, threshold = 24) {
  if (a.width !== b.width || a.height !== b.height) return 1
  let changed = 0
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > threshold) changed++
  }
  return changed / (a.width * a.height)
}

/** Brightness average and spread. A black or blank picture has almost no spread. */
export function brightness(image) {
  let sum = 0, squares = 0
  const count = image.width * image.height
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2]
    sum += value
    squares += value * value
  }
  const mean = sum / count
  return { mean: +mean.toFixed(1), spread: +Math.sqrt(squares / count - mean * mean).toFixed(1) }
}

/** The main 3D camera read from what the game sends to the graphics card, or null. */
export async function camera(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))))
  return page.evaluate(() => window.__probe.camera())
}

/** A pretend standard controller. Add as an init script, then use pad(). */
export const PAD = `(() => {
  const pad = { id: 'Verifier pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }
  let plugged = false
  navigator.getGamepads = () => [plugged ? pad : null, null, null, null]
  window.__pad = {
    plug(on) {
      plugged = on
      const event = new Event(on ? 'gamepadconnected' : 'gamepaddisconnected')
      Object.defineProperty(event, 'gamepad', { value: pad })
      window.dispatchEvent(event)
    },
    button(index, value) { pad.buttons[index] = { pressed: value > 0.1, touched: value > 0, value }; pad.timestamp = performance.now() },
    axis(index, value) { pad.axes[index] = value; pad.timestamp = performance.now() },
  }
})()`

export const powershell = command =>
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8' }).trim()

const HUBS = { fl: [0.66, 0.32, 1.1], fr: [-0.66, 0.32, 1.1], rl: [0.76, 0.38, -1.1], rr: [-0.855, 0.42, -1.1] }
const sub = (a, b) => a.map((value, i) => value - b[i])
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => a.map(value => value / Math.hypot(...a))
const frame = (a, b, c) => {
  const x = unit(sub(b, a)), z = unit(cross(x, sub(c, a)))
  return [x, cross(z, x), z]
}

/** Finds the drawn car by its four hub positions from the contract. Null if the wheels were merged. */
export function findCar(models) {
  const places = [...new Map(models.map(m => [m.slice(12, 15).map(value => value.toFixed(3)).join(), m.slice(12, 15)])).values()]
  const matches = (a, b, one, two) => Math.abs(Math.hypot(...sub(a, b)) - Math.hypot(...sub(HUBS[one], HUBS[two]))) < 0.05
  const local = frame(HUBS.rl, HUBS.rr, HUBS.fl)
  for (const rl of places) for (const rr of places) {
    if (rl === rr || !matches(rl, rr, 'rl', 'rr')) continue
    for (const fl of places) {
      if (!matches(rl, fl, 'rl', 'fl') || !matches(rr, fl, 'rr', 'fl')) continue
      const world = frame(rl, rr, fl)
      const turn = (point, from, to) => [0, 1, 2].map(i => from.reduce((sum, axis, k) => sum + to[k][i] * dot(axis, point), 0))
      const toWorld = point => turn(sub(point, HUBS.rl), local, world).map((value, i) => value + rl[i])
      const toLocal = point => turn(sub(point, rl), world, local).map((value, i) => value + HUBS.rl[i])
      const up = sub(toWorld([0, 1, 0]), toWorld([0, 0, 0]))
      if (up[1] > 0.8 && places.some(place => Math.hypot(...sub(place, toWorld(HUBS.fr))) < 0.06)) {
        const nose = sub(toWorld([0, 0, 1]), toWorld([0, 0, 0]))
        return { origin: toWorld([0, 0, 0]), nose, toLocal }
      }
    }
  }
  return null
}

/** Camera seen from the car: angle around it, height angle, distance from its middle. */
export async function aroundCar(page) {
  const view = await camera(page)
  if (!view) return null
  const car = findCar(view.models)
  const at = car ? car.toLocal(view.position) : view.position
  const from = sub(at, [0, 0.8, 0])
  return {
    at, found: Boolean(car), fov: view.fov, world: view.position,
    angle: Math.atan2(from[0], from[2]), rise: Math.atan2(from[1], Math.hypot(from[0], from[2])), distance: Math.hypot(...from),
  }
}
export const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

export async function withGame(options, run) {
  const server = await serve(options.dist ?? path.join(options.clone, 'dist'))
  let chrome
  try {
    chrome = await launch()
    await run({ url: server.url, browser: chrome.browser, server })
  } finally {
    await chrome?.close()
    await server.close()
  }
}
