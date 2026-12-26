// AC-0.4 and the sound half of 0.13. HEAVY: needs the machine.
// node 12-settings.mjs --clone=<dir> [--out=<dir>]
import { args, openPage, ready, report, sleep, state, withGame } from './lib.mjs'

const options = args()
const result = report('12-settings', options)
const same = (a, b) => a.quality === b.quality && a.volume === b.volume && (b.steeringHelp === undefined || a.steeringHelp === b.steeringHelp)
const valid = settings => ['low', 'high'].includes(settings?.quality) && Number.isFinite(settings.volume) && settings.volume >= 0 && settings.volume <= 1 && Number.isFinite(settings.steeringHelp) && settings.steeringHelp >= 0 && settings.steeringHelp <= 1

await withGame(options, async ({ url, browser }) => {
  const opened = Date.now()
  const { page, log, close } = await openPage(browser, url)
  const slowest = 4_000 + 3 * (Date.now() - opened) // a start-up slower than this counts as never starting
  const defaults = (await state(page)).settings
  result.check('AC-0.4', 'first visit starts with valid defaults', valid(defaults), defaults)
  result.check('AC-0.4', 'defaults are Low and volume 0.7', same(defaults, { quality: 'low', volume: 0.7 }), defaults)

  for (const wanted of [{ quality: 'high', volume: 0.25, steeringHelp: 0 }, { quality: 'low', volume: 0.75, steeringHelp: 1 }, { quality: 'low', volume: 0, steeringHelp: 0.35 }, { quality: 'high', volume: 1, steeringHelp: 0.7 }]) {
    await page.evaluate(value => window.__game.setSettings(value), wanted)
    await sleep(400)
    await page.reload()
    await ready(page)
    const got = (await state(page)).settings
    result.check('AC-0.4', `kept after a reload: ${wanted.quality}, volume ${wanted.volume}, steering help ${wanted.steeringHelp}`, same(got, wanted), got)
  }

  const saved = await page.evaluate(() => Object.entries(localStorage))
  if (result.check('AC-0.4', 'saved data found in localStorage', saved.length > 0, saved)) {
    const bad = ['', 'garbage{', 'null', '[]', '{}', '0', '"high"', '{"quality":"ultra","volume":0.5}', '{"quality":"low","volume":9}', '{"quality":"low","volume":-1}',
      '{"quality":"low","volume":"loud"}', '{"quality":"low","volume":null}', '{"quality":"low","volume":0.7}', '{"quality":"low","volume":0.7,"steeringHelp":7}', '{"quality":"low","volume":0.7,"steeringHelp":"much"}', '{"quality":7}', '{"__proto__":{"quality":"ultra"}}', 'x'.repeat(100_000)]
    // The same damage inside whatever shape the game really saves.
    for (const [, text] of saved) {
      try {
        const damage = (value, junk) => value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, damage(inner, junk)])) : junk
        for (const junk of [null, 'junk', -5, 1e9, {}, []]) bad.push(JSON.stringify(damage(JSON.parse(text), junk)))
      } catch { /* not JSON, the plain list is enough */ }
    }
    for (const text of [...new Set(bad)]) {
      const before = log.problems.length
      await page.evaluate(({ keys, value }) => { for (const key of keys) localStorage.setItem(key, value) }, { keys: saved.map(([key]) => key), value: text })
      await page.reload()
      const started = await ready(page, slowest).then(() => true, () => false)
      const got = started ? (await state(page)).settings : null
      result.check('AC-0.4', `bad saved data: ${text.slice(0, 60) || '(empty)'}`, valid(got) && log.problems.length === before, { got, errors: log.problems.slice(before) })
      if (['garbage{', 'null', ''].includes(text)) result.check('AC-0.4', `falls back to the defaults: ${text || '(empty)'}`, got && same(got, defaults), got)
    }
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await ready(page)
    result.check('AC-0.4', 'missing saved data gives the defaults', same((await state(page)).settings, defaults))
  }
  result.check('AC-0.16', 'no errors during the settings run', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  await close()

  const blocked = await openPage(browser, url, { init: [`Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError') } })`] }).catch(error => ({ error }))
  result.info('AC-0.4', 'with storage blocked by the browser', blocked.error ? `does not start: ${blocked.error.message.split('\n')[0]}` : `starts; errors: ${blocked.log.problems.join(' ; ') || 'none'}`)
  await blocked.close?.()

  // Sound: measured where it reaches the speakers.
  const sound = await openPage(browser, url)
  const audio = () => sound.page.evaluate(() => ({ graph: window.__probe.audio(), media: window.__probe.media() }))
  result.info('AC-0.13', 'sound before the first press', await audio())
  await sound.page.keyboard.press('ArrowDown', { delay: 60 })
  await sound.page.evaluate(() => window.__game.goto('settings'))
  await sleep(2500)
  const loudness = async volume => {
    await sound.page.evaluate(value => window.__game.setSettings({ volume: value }), volume)
    await sleep(1000)
    const levels = []
    for (let i = 0; i < 10; i++) {
      const { graph, media } = await audio()
      // A plain <audio> element that is not routed through Web Audio has only its volume to read.
      levels.push(graph.length ? Math.max(...graph.map(item => item.rms)) : Math.max(0, ...media.map(item => item.paused ? 0 : item.volume)))
      await sleep(350)
    }
    return levels.reduce((sum, level) => sum + level, 0) / levels.length
  }
  const levels = { full: await loudness(1), half: await loudness(0.5), off: await loudness(0), again: await loudness(1) }
  result.check('AC-0.13', 'sound plays after the first key press', levels.full > 0.0005, { ...levels, ...await audio() })
  result.check('AC-0.13', 'half volume is quieter than full', levels.half < levels.full * 0.9 && levels.half > 0, levels)
  result.check('AC-0.13', 'volume 0 is silent, and sound comes back', levels.off < levels.full * 0.001 + 1e-6 && levels.again > levels.half, levels)
  result.look('AC-0.13', 'loud enough to hear on real speakers', `full volume ${(20 * Math.log10(levels.full || 1e-9)).toFixed(0)} dB; the owner has to hear it`)
  result.check('AC-0.16', 'no errors during the sound run', sound.log.problems.length === 0, sound.log.problems.join(' ; ') || 'none')
  await sound.close()
})
result.save()
