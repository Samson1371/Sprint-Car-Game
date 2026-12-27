// The one place that knows the names in src/core/README.md. Everything else uses start(), step(), frame and reset().
import './ts-hooks.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export async function loadCore(options) {
  const folder = path.resolve(options.core ?? path.join(options.clone, 'src/core'))
  const file = ['index.ts', 'index.mjs'].map(name => path.join(folder, name)).find(name => fs.existsSync(name))
  if (!file) throw new Error(`No index in ${folder}`)
  const core = await import(pathToFileURL(file).href)
  const need = (...names) => { const name = names.find(item => core[item]); if (!name) throw new Error(`src/core has no ${names.join(' or ')}: update core.mjs from src/core/README.md`); return core[name] }
  await core.loadPhysics?.()
  const Simulation = need('Simulation'), createInput = need('createDriverInput')
  // A first visit's settings, as the player gets them.
  const settings = path.join(folder, '../../config/settings.ts')
  const defaults = fs.existsSync(settings) ? (await import(pathToFileURL(settings).href)).defaultSettings : {}
  // --tuning=steeringSpeed:0.5 moves a slider of the F2 panel, to prove that a check notices a worse car.
  const moved = options.tuning ? { ...(await import(pathToFileURL(path.join(folder, '../../config/tuning.ts')).href)).defaultTuning(), ...Object.fromEntries(options.tuning.split(',').map(item => { const [name, value] = item.split(':'); return [name, Number(value)] })) } : undefined
  /** A drive as the Drive button starts it. Controls: { steer, gas, brake } and { left, right, up, down } for held keys. */
  const start = ({ seed = 1, steeringHelp = defaults.steeringHelp, tuning = moved } = {}) => {
    const simulation = new Simulation({ seed, ...(steeringHelp === undefined ? {} : { steeringHelp }), ...(tuning ? { tuning } : {}) })
    const input = createInput()
    return {
      simulation,
      get frame() { return simulation.frame },
      step({ steer = 0, gas = 0, brake = 0, left = false, right = false, up = false, down = false } = {}) {
        Object.assign(input, { steer, gas, brake })
        Object.assign(input.keys, { left, right, gas: up, brake: down })
        simulation.step(input)
        return simulation.frame
      },
      reset: () => simulation.reset(),
      setHelp: value => 'steeringHelp' in simulation ? simulation.steeringHelp = value : simulation.setSteeringHelp(value),
    }
  }
  /** The F8 driver: a function from the drive to controls. It fills in the input before each step. */
  const testDriver = () => {
    const make = need('createTestDriver', 'TestDriver')
    const driver = /^class/.test(String(make)) ? new make() : make()
    const input = createInput()
    const controls = frame => { const own = driver.drive(frame, input), { steer, gas, brake } = own && typeof own === 'object' ? own : input; return { steer, gas, brake } } // for run()
    return { controls, step(drive) { const own = driver.drive(drive.simulation.frame, input); drive.simulation.step(own && typeof own === 'object' ? own : input); return drive.simulation.frame } }
  }
  return { STEP: need('STEP'), start, testDriver, defaults, names: Object.keys(core) }
}
