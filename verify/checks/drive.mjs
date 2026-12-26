// Driving the real game in the browser: starting a drive, a pilot at the pretend controller or the keys, and reading the tape.
import path from 'node:path'
import { PAD, openPage, sleep, state, until } from './lib.mjs'
import { read } from './drivers.mjs'

export const LOCK = 0.4 // only a guess for my own steering; the real lock is measured in Node by fullLock()

/** A page with the recorder and a pretend controller. */
export async function openDrive(browser, url, { init = [], plugged = true, ...rest } = {}) {
  const opened = await openPage(browser, url, { init: [{ path: path.join(import.meta.dirname, 'tape.js') }, PAD, ...(plugged ? ['window.__pad.plug(true)'] : []), ...init], ...rest })
  await opened.page.bringToFront()
  return opened
}
export const race = page => page.evaluate(() => window.__game.race ? JSON.parse(JSON.stringify(window.__game.race)) : null)
/** Starts a drive by the test hook. True once the race state is there. */
export async function startDrive(page) {
  await page.evaluate(() => window.__game.goto('race'))
  return await until(page, { screen: 'race' }, 5000) && page.waitForFunction(() => window.__game.race !== null, null, { timeout: 5000 }).then(() => true, () => false)
}
/** Sets the pretend controller: left stick to steer, right trigger gas, left trigger brake. */
export const hands = (page, { steer = 0, gas = 0, brake = 0 } = {}) => page.evaluate(input => {
  window.__pad.axis(0, -input.steer); window.__pad.button(7, input.gas); window.__pad.button(6, input.brake)
}, { steer, gas, brake })
/** Drives with one of my own drivers for some seconds. watch(car, frame) may return true to stop. */
export async function pilot(page, driver, seconds, watch) {
  const end = Date.now() + seconds * 1000
  let frame = await race(page)
  while (Date.now() < end && frame) {
    const { steer = 0, gas = 0, brake = 0 } = driver(frame)
    frame = await page.evaluate(input => new Promise(done => {
      window.__pad.axis(0, -input.steer); window.__pad.button(7, input.gas); window.__pad.button(6, input.brake)
      requestAnimationFrame(() => done(window.__game.race ? JSON.parse(JSON.stringify(window.__game.race)) : null))
    }), { steer, gas, brake })
    if (frame && await watch?.(read(frame), frame)) break
  }
  await hands(page)
  return frame && read(frame)
}
export const tape = { start: page => page.evaluate(() => window.__tape.start()), stop: page => page.evaluate(() => window.__tape.stop()) }
/** Records while something happens. */
export async function record(page, during) {
  await tape.start(page)
  await during()
  return (await tape.stop(page)).filter(row => !row.none)
}
export const press = async (page, key, ms = 60) => { await page.keyboard.press(key, { delay: ms }); await sleep(150) }
export const tap = async (page, button) => {
  await page.evaluate(index => window.__pad.button(index, 1), button); await sleep(130)
  await page.evaluate(index => window.__pad.button(index, 0), button); await sleep(130)
}
/** A tape row as a RaceFrame, so read() and my drivers can use it. */
export const asFrame = row => ({ car: { position: { x: row.p[0], y: row.p[1], z: row.p[2] }, rotation: { x: row.q[0], y: row.q[1], z: row.q[2], w: row.q[3] }, velocity: { x: row.v[0], y: row.v[1], z: row.v[2] }, steer: row.steer } })

// ---------- Judging, tested in selftest/pure-race.mjs ----------
/** Largest change in anything the game shows, over rows that should all be the same. */
export function stillness(rows) {
  const flat = row => [...row.p, ...row.q, ...row.v, row.rpm, row.lap.current ?? 0, ...row.wheels.flat()]
  const first = flat(rows[0])
  return Math.max(...rows.map(row => Math.max(...flat(row).map((value, i) => Math.abs(value - first[i])))))
}
/** Seconds the game should count for a drawn frame. It drops what goes over 0.1 s on purpose, so a stall never makes a bigger step. */
export const counted = ms => Math.min(ms, 100) / 1000
/** Speed of the lap clock against real time: 1 is right. Time lost in a recorded long frame is allowed; any other loss shows. */
export function clockRate(rows) {
  const timed = rows.filter(row => row.lap.current !== null)
  return (timed.at(-1).lap.current - timed[0].lap.current) / timed.slice(1).reduce((sum, row, i) => sum + counted(row.now - timed[i].now), 0)
}
/** Furthest a drive's points lie from another drive's path, in metres. */
export function pathGap(one, two) {
  let worst = 0, at = 0
  for (const row of two) {
    let best = Infinity, where = at, past = false
    for (let i = Math.max(0, at - 5); i < Math.min(one.length - 1, at + 400); i++) {
      const a = one[i].p, b = one[i + 1].p, dx = b[0] - a[0], dz = b[2] - a[2], long = dx * dx + dz * dz
      const along = long ? Math.min(1, Math.max(0, ((row.p[0] - a[0]) * dx + (row.p[2] - a[2]) * dz) / long)) : 0
      const far = Math.hypot(a[0] + dx * along - row.p[0], a[2] + dz * along - row.p[2])
      if (far < best) { best = far; where = i; past = (i === 0 && along === 0) || (i === one.length - 2 && along === 1) }
      else if (best < 0.02 && far > 1) break
    }
    // The two tapes don't start and stop at the same instant, so points past either end don't count.
    if (!past) worst = Math.max(worst, best)
    at = where
  }
  return worst
}
export { sleep, state, until }
