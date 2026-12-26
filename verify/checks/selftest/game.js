// Stand-in game for testing the checks. window.BREAK names the faults to show on purpose.
import * as THREE from 'three'
import { GLTFLoader } from './three/loaders/GLTFLoader.js'

const broken = new Set(window.BREAK.split(','))
const defaults = { quality: 'low', volume: 0.7 }
const read = () => {
  if (broken.has('saved')) return { ...defaults, ...JSON.parse(localStorage.getItem('settings') ?? '{}') }
  try {
    const { quality, volume } = JSON.parse(localStorage.getItem('settings')) ?? {}
    if (['low', 'high'].includes(quality) && volume >= 0 && volume <= 1 && typeof volume === 'number') return { quality, volume }
  } catch { /* fall back */ }
  return { ...defaults }
}
const state = { screen: 'menu', camera: 'grandstand', scheme: 0, settings: read(), buildId: 'abcdef1' }

/** A card with a Reload button for every device. On purpose: mouse only, or with Space, Tab or the controller dead,
 * a held button reloading over and over, or every button dead after one reload. */
let shown = null
const showCard = text => {
  const button = Object.assign(document.createElement('button'), { textContent: 'Reload', onclick: () => location.reload() })
  shown = Object.assign(document.createElement('div'), { className: broken.has('plain') ? '' : 'card', textContent: text })
  shown.append(button)
  document.body.append(shown)
  if (broken.has('mouseonly')) { button.tabIndex = -1; return }
  button.focus()
  const dead = broken.has('once') && performance.getEntriesByType('navigation')[0].type === 'reload'
  button.onkeydown = event => {
    if (event.code === 'Enter' && (dead || event.repeat && !broken.has('repeat'))) event.preventDefault()
    if (event.code === 'Tab') { event.preventDefault(); if (broken.has('notab')) { button.tabIndex = -1; button.blur() } }
  }
  button.onkeyup = event => { if (event.code === 'Space' && broken.has('nospace')) event.preventDefault() }
  if (broken.has('nopad') || dead) return
  let held = !broken.has('repeat')
  const poll = () => {
    if (!shown) return
    const down = Boolean(navigator.getGamepads().find(Boolean)?.buttons[0].pressed)
    if (down && !held) location.reload()
    held = down
    requestAnimationFrame(poll)
  }
  poll()
}
/** Failed start: a card with the cause, or on purpose something worse. */
const stop = (text, error) => {
  if (!broken.has('stuck')) document.querySelector('#loading').remove()
  if (!broken.has('stuck') && !broken.has('blank')) showCard(broken.has('cause') ? 'WebGL is not available.' : text)
  throw error
}
let renderer
try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch (error) { stop('This game needs WebGL, and it is turned off.', error) }
renderer.info.autoReset = false
document.body.prepend(renderer.domElement)
renderer.domElement.addEventListener('webglcontextlost', () => showCard('The graphics dropped out and could not draw. WebGL should come back.'))
renderer.domElement.addEventListener('webglcontextrestored', () => { shown.remove(); shown = null })
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200)
scene.add(new THREE.HemisphereLight(0xffffff, 0x553311, 2))
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7a4020 }))
const poles = Array.from({ length: 12 }, (_, i) => {
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff * (i % 2) + 0x2040a0 }))
  pole.position.set(12 * Math.cos(i), 3, 12 * Math.sin(i))
  return pole
})
scene.add(ground, ...poles)
const load = async name => {
  const { scene: model } = await new GLTFLoader().loadAsync(`./models/${name}.glb`)
  model.traverse(node => { if (node.isMesh) { node.geometry.computeVertexNormals(); node.material = node.material.clone(); node.material.side = THREE.DoubleSide } })
  return model
}
const low = await load('car-low').catch(error => stop('A file did not download. Check your connection.', error))
let high = null, model = low, notice = ''
document.querySelector('#loading').remove()
const holder = new THREE.Group()
holder.position.set(2, 0, 3)
holder.rotation.y = 0.8
holder.add(model)
scene.add(holder)

let audio = null
const sound = () => {
  if (audio) return
  const context = new AudioContext()
  const tone = context.createOscillator(), gain = context.createGain()
  tone.connect(gain).connect(context.destination)
  tone.start()
  audio = { gain }
}
const save = () => localStorage.setItem('settings', JSON.stringify(state.settings))
const apply = change => {
  Object.assign(state.settings, change)
  if (!broken.has('forget')) save()
  if (change.quality) { notice = ''; swap() }
  draw()
}
/** High is tried twice. If it does not load, the game goes back to Low and Settings says so. */
async function swap() {
  for (let tries = 1; state.settings.quality === 'high' && !high; tries++) {
    try { high = await load('car') } catch {
      if (tries < 2 || broken.has('endless')) { await new Promise(resolve => setTimeout(resolve, 300)); continue }
      if (!broken.has('stayhigh')) apply({ quality: 'low' })
      if (!broken.has('quiet')) notice = 'High did not load, so the game is back on Low.'
      draw()
      return
    }
  }
  holder.remove(model)
  model = state.settings.quality === 'high' ? high : low
  holder.add(model)
}
const go = screen => { state.screen = screen; focus = 0; draw() }

let focus = 0
const items = () => ({
  menu: [['Drive - Coming in stage 1', () => {}], ...['garage', 'track', 'settings'].map(screen => [screen, () => go(screen)])],
  garage: [[`Scheme ${state.scheme}`, () => {}, step => { state.scheme = (state.scheme + step + 3) % 3; draw() }], ['Back', () => go('menu')]],
  track: [...['grandstand', 'turn', 'helmet'].map(name => [name, () => { state.camera = name; draw() }]), ['Back', () => go('menu')]],
  settings: [['Low', () => apply({ quality: 'low' })], ['High', () => apply({ quality: 'high' })],
    ['volume', () => {}, step => apply({ volume: Math.min(1, Math.max(0, +(state.settings.volume + step * 0.1).toFixed(2))) })], ['Back', () => go('menu')]],
}[state.screen])
const panel = document.querySelector('#panel')
function draw() {
  panel.replaceChildren(...items().map(([text, accept, adjust], index) => {
    if (text === 'volume') {
      const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1, step: 0.05, value: state.settings.volume, title: 'volume' })
      slider.addEventListener('change', () => apply({ volume: Number(slider.value) }))
      if (index === focus) slider.className = 'on'
      return slider
    }
    const button = Object.assign(document.createElement('button'), { textContent: text, className: index === focus ? 'on' : '' })
    button.addEventListener('click', () => adjust ? adjust(1) : accept())
    return button
  }))
  if (state.screen === 'menu') panel.append(`build ${state.buildId}`)
  if (state.screen === 'settings' && notice) panel.append(Object.assign(document.createElement('p'), { textContent: notice }))
}
const act = action => {
  sound()
  const list = items()
  if (action === 'up') focus = Math.max(0, focus - 1)
  if (action === 'down') focus = Math.min(list.length - 1, focus + 1)
  if (action === 'accept') return list[focus][1]()
  if (action === 'back' && state.screen !== 'menu') return go('menu')
  if (action === 'left') list[focus][2]?.(-1)
  if (action === 'right') list[focus][2]?.(1)
  draw()
}
const held = new Set()
addEventListener('keydown', event => {
  if (shown && !broken.has('leak')) return
  held.add(event.code)
  const action = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'accept', Escape: 'back' }[event.code]
  if (action) { event.preventDefault(); if (!event.repeat) act(action) }
})
addEventListener('keyup', event => held.delete(event.code))
addEventListener('pointerdown', sound)

const orbit = { angle: 0.5, rise: 0.3, distance: 6 }
const turn = (x, y, zoom) => {
  orbit.angle += x
  orbit.rise = Math.min(1.2, Math.max(broken.has('floor') ? -0.6 : 0.05, orbit.rise + y))
  orbit.distance = Math.min(9, Math.max(broken.has('through') ? 0.5 : 3.5, orbit.distance * Math.exp(zoom)))
}
let dragging = false
renderer.domElement.addEventListener('pointerdown', () => { dragging = true })
addEventListener('pointerup', () => { dragging = false })
addEventListener('pointermove', event => { if (dragging && state.screen === 'garage') turn(-event.movementX * 0.01, event.movementY * 0.01, 0) })
renderer.domElement.addEventListener('wheel', event => turn(0, 0, event.deltaY * 0.001), { passive: true })

let pressed = new Set()
const controller = dt => {
  const pad = broken.has('pad') ? null : navigator.getGamepads().find(Boolean)
  if (!pad) return
  const now = new Set([[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'], [0, 'accept'], [1, 'back']].filter(([index]) => pad.buttons[index].pressed).map(([, action]) => action))
  if (pad.axes[1] > 0.5) now.add('down')
  if (!shown || broken.has('leak')) for (const action of now) if (!pressed.has(action)) act(action)
  pressed = now
  turn(pad.axes[2] * dt * 2, pad.axes[3] * dt, (pad.buttons[6].value - pad.buttons[7].value) * dt)
}

const meters = new Set()
let last = performance.now()
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  controller(dt)
  if (held.has('KeyA')) turn(-dt * 2, 0, 0)
  if (held.has('KeyD')) turn(dt * 2, 0, 0)
  if (held.has('Equal')) turn(0, 0, -dt)
  if (held.has('Minus')) turn(0, 0, dt)
  if (audio) audio.gain.gain.value = broken.has('silent') ? 0.1 : state.settings.volume * 0.1
  model.traverse(node => { if (node.isMesh) node.material.color.setHex([0xdd2211, 0x1144dd, 0xeecc11][broken.has('paint') ? 0 : state.scheme]) })
  scene.background = new THREE.Color(state.settings.quality === 'high' && !broken.has('quality') ? 0x203050 : 0x050508)
  const inside = state.screen === 'track' && state.camera === 'helmet'
  if (state.screen === 'garage') {
    camera.position.setFromSphericalCoords(orbit.distance, Math.PI / 2 - orbit.rise, orbit.angle).add(holder.position).add(new THREE.Vector3(0, 0.8, 0))
    camera.lookAt(holder.position.x, 0.8, holder.position.z)
  } else if (inside) {
    camera.position.copy(holder.localToWorld(new THREE.Vector3(0, 1.3, -0.1)))
    camera.lookAt(holder.localToWorld(new THREE.Vector3(0, 0.9, 5)))
  } else {
    camera.position.set(...(state.screen === 'track' && state.camera === 'turn' ? [7, 0.8, 5] : [-10, 6, -12]))
    camera.lookAt(holder.position)
  }
  const width = innerWidth, height = innerHeight
  if (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height) {
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  renderer.info.reset()
  renderer.render(scene, camera)
  for (const meter of meters) meter(now)
})
draw()
if (state.settings.quality === 'high') swap()
if (broken.has('outside')) fetch('https://example.com/').catch(() => {})
if (broken.has('missing')) fetch('/logo.png')

const context = renderer.getContext()
window.__game = {
  ready: true, state, buildId: state.buildId, goto: go,
  setCamera(id) { state.camera = id; draw() },
  setScheme(id) { state.scheme = id; draw() },
  setSettings: apply,
  stats: () => ({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, gpu: context.getParameter(context.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }),
  measure: seconds => new Promise(resolve => {
    const times = []
    const meter = now => {
      times.push(now)
      if (now - times[0] < seconds * 1000) return
      meters.delete(meter)
      const frameTimesMs = times.slice(1).map((time, i) => time - times[i])
      const frames = frameTimesMs.toSorted((a, b) => b - a)
      const worst = frames.slice(0, Math.max(1, Math.round(frames.length / 100)))
      resolve({ averageFps: frames.length / ((times.at(-1) - times[0]) / 1000), slowest1PercentFps: 1000 * worst.length / worst.reduce((sum, value) => sum + value, 0), longestFrameMs: frames[0], frames: frames.length, frameTimesMs })
    }
    meters.add(meter)
  }),
}
