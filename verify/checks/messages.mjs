// Reads what the player is told when something fails to load. The rules are plain functions, so they are tested without a browser.
const FAILED = /could ?n['’]?t|could not|can ?not|can['’]t|did ?n['’]?t|did not|was ?n['’]?t|won['’]t|fail|error|unable|missing|went wrong|unavailable|not available|not support|unsupported|turned off|blocked/i
const GRAPHICS = /webgl|hardware acceleration|3d (graphics|view|drawing)|graphics (card|chip|driver|system|support)/i
const FILE = /\bfiles?\b|download|\bload|connection|network|internet|fetch|offline|\.glb/i

/** 'graphics', 'file', 'unclear' (something failed, no cause given) or null (nothing says it failed). */
export function cause(lines) {
  const told = lines.join(' ')
  if (!FAILED.test(told)) return null
  return GRAPHICS.test(told) ? 'graphics' : FILE.test(told) ? 'file' : 'unclear'
}
/** Lines still telling the player to wait. "Loading failed" is not one of them. */
export const waiting = lines => lines.filter(line => /\bloading\b/i.test(line) && !FAILED.test(line))
/** Lines that were not there before. */
export const added = (before, after) => after.filter(line => !before.includes(line))
/** True if these new lines say that High did not work and the game is on Low. */
export const saysBackToLow = lines => { const told = lines.join(' '); return /\bhigh\b/i.test(told) && (FAILED.test(told) || /\blow\b/i.test(told)) && !waiting(lines).length }

/** The text a player can see, one entry per element. */
export const visibleText = page => page.evaluate(() => [document.body, ...document.body?.querySelectorAll('*') ?? []]
  .filter(item => item?.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
  .map(item => [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent.trim()).filter(Boolean).join(' '))
  .filter(Boolean))

/** Whether the element with this text sits in something with its own background or border, in the game's own font. */
export const styledCard = (page, text) => page.evaluate(wanted => {
  const own = item => [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent.trim()).filter(Boolean).join(' ')
  const line = [...document.body.querySelectorAll('*')].find(item => own(item) === wanted)
  if (!line) return { styled: false, why: 'the text sits straight on the page' }
  const font = getComputedStyle(line).fontFamily
  for (let item = line; item && item !== document.body; item = item.parentElement) {
    const look = getComputedStyle(item)
    if (look.backgroundColor !== 'rgba(0, 0, 0, 0)' || look.backgroundImage !== 'none' || parseFloat(look.borderTopWidth) > 0) return { styled: !/^"?times/i.test(font), font, box: item.getBoundingClientRect().toJSON() }
  }
  return { styled: false, font, why: 'no background or border' }
}, text)
