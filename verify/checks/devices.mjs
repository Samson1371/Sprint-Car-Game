// Drives the game with one device at a time, knowing only what a player knows: the screens, the
// arrow keys, Enter, Escape, the standard controller buttons, and what can be clicked.
import { sleep, state } from './lib.mjs'

export const DIRECTIONS = ['down', 'up', 'right', 'left']
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', accept: 'Enter', back: 'Escape', pause: 'Escape' }
const BUTTONS = { up: 12, down: 13, left: 14, right: 15, accept: 0, back: 1, pause: 9 }

export const keyboard = page => presser('keyboard', page, async action => {
  await page.keyboard.press(KEYS[action], { delay: 60 })
  await sleep(120)
})
export const gamepad = page => presser('controller', page, async action => {
  await page.evaluate(button => window.__pad.button(button, 1), BUTTONS[action])
  await sleep(130)
  await page.evaluate(button => window.__pad.button(button, 0), BUTTONS[action])
  await sleep(130)
})

function presser(name, page, press) {
  const device = {
    name, press,
    async back() {
      await press('back')
      return (await state(page)).screen === 'menu'
    },
    /** From the menu, tries every item until the wanted screen opens. */
    async enter(screen) {
      if ((await state(page)).screen === screen) return true
      // The menu may start at the top each time or remember the last item, so count the steps each try.
      for (const [direction, steps] of DIRECTIONS.flatMap(item => [0, 1, 2, 3, 4].map(count => [item, count]))) {
        for (let step = 0; step < steps; step++) await press(direction)
        await press('accept')
        const now = (await state(page)).screen
        if (now === screen) return true
        // The first item is Drive since stage 1. Its way out is the pause screen.
        if (now === 'race' || now === 'pause') { if (!await device.quitDrive()) return false } else if (now !== 'menu' && !await device.back()) return false
      }
      return false
    },
    /** Out of a drive the way a player goes: pause, then try the items until one leads to the menu. */
    async quitDrive() {
      const at = async () => (await state(page)).screen
      for (const steps of [1, 2, 3, 4, 0]) {
        if (await at() === 'race') await press('pause') // spec 5.3: Esc or Start
        if (await at() !== 'pause') return await at() === 'menu'
        for (let step = 0; step < steps; step++) await press('down')
        await press('accept')
        if (await at() === 'menu') return true
        if (await at() === 'settings') await press('back')
      }
      return false
    },
    /** Walks over everything on a screen, calls note() after each press, and stops once done() is true. */
    async walk(screen, note, done) {
      for (const direction of DIRECTIONS) {
        for (let step = 0; step < 7; step++) {
          for (const action of [direction, 'accept', 'right', 'left']) {
            await press(action)
            await note()
            if (done()) return
            if ((await state(page)).screen === screen) continue
            // That was the way out. Come back and step past it.
            if ((await state(page)).screen !== 'menu' && !await device.back()) return
            if (!await device.enter(screen)) return
            for (let past = 0; past <= step; past++) await press(direction)
          }
        }
      }
    },
  }
  return device
}

/** Everything on screen that a mouse could click, by what is really on top at that point. */
export const clickable = page => page.evaluate(() => {
  const pointer = element => element && getComputedStyle(element).cursor === 'pointer'
  const listed = 'button,a,input,select,label,[role],[tabindex],[onclick],[class*="slider" i],[class*="volume" i]'
  return [...document.body.querySelectorAll('*')]
    .filter(element => element.tagName !== 'CANVAS' && (element.matches(listed) || (pointer(element) && !pointer(element.parentElement))))
    .map(element => {
      const box = element.getBoundingClientRect()
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      const top = document.elementFromPoint(x, y)
      return {
        x, y, left: box.x, width: box.width, height: box.height, tag: element.tagName, slider: element.matches('input[type=range],[role=slider]'),
        text: (element.innerText || element.getAttribute('aria-label') || element.title || element.value || '').trim().replace(/\s+/g, ' ').slice(0, 60),
        onTop: Boolean(top && (element.contains(top) || top.contains(element))) && top.tagName !== 'CANVAS',
      }
    })
    .filter(item => item.onTop && item.width > 2 && item.height > 2 && item.width < 1200)
})

export function mouse(page) {
  const click = async (x, y) => {
    await page.mouse.move(x, y, { steps: 3 })
    await page.mouse.down()
    await sleep(60)
    await page.mouse.up()
    await sleep(200)
  }
  const byText = async pattern => (await clickable(page)).filter(item => pattern.test(item.text)).sort((a, b) => a.width * a.height - b.width * b.height)[0]
  const device = {
    name: 'mouse', click, byText,
    async back() {
      const item = await byText(/\b(back|menu|return|exit|close)\b|^[×✕←]/i)
      if (item) await click(item.x, item.y)
      return (await state(page)).screen === 'menu'
    },
    async enter(screen) {
      if ((await state(page)).screen === screen) return true
      const item = await byText(new RegExp(`\\b${screen}\\b`, 'i'))
      if (item) await click(item.x, item.y)
      return (await state(page)).screen === screen
    },
    async walk(screen, note, done) {
      const count = (await clickable(page)).length
      for (let index = 0; index < count; index++) {
        for (const share of [0.5, 0.1, 0.9]) {
          const item = (await clickable(page))[index]
          if (!item || (share !== 0.5 && item.width < 80)) continue
          await click(item.left + item.width * share, item.y)
          await note()
          if (done()) return
          if ((await state(page)).screen !== screen) {
            if ((await state(page)).screen !== 'menu') await device.back()
            if (!await device.enter(screen)) return
          }
        }
      }
    },
  }
  return device
}

/** A point on the 3D picture with no menu on top, nearest the middle. */
export const freePoint = page => page.evaluate(() => {
  const spots = []
  for (let x = 80; x < innerWidth; x += 40) for (let y = 80; y < innerHeight; y += 40) {
    const top = document.elementFromPoint(x, y)
    if (top?.tagName === 'CANVAS') spots.push({ x, y, far: Math.hypot(x - innerWidth / 2, y - innerHeight / 2) })
  }
  return spots.sort((a, b) => a.far - b.far)[0] ?? null
})
