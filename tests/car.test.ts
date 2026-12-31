import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { carConfig } from '../config/car'
import { trackConfig } from '../config/track'
import { createDriverInput, loadPhysics, type Simulation, STEP } from '../src/core'
import { LAP_LENGTH } from '../src/core/track/shape'
import { ahead, DEGREES, drive, driveTo, everyNumberIsReal, follow, holdKeys, newDrive, read, spinWatch } from './support/driving'

beforeAll(loadPhysics)

const open: Simulation[] = []
function start(...options: Parameters<typeof newDrive>): Simulation {
  const simulation = newDrive(...options)
  open.push(simulation)
  return simulation
}
afterEach(() => {
  for (const simulation of open.splice(0)) simulation.dispose()
})

const totalLoad = ({ frame }: Simulation): number => frame.car.wheels.reduce((sum, wheel) => sum + wheel.load, 0)

describe('the car (AC-1.1, 1.2)', () => {
  it('starts a little behind the line, pointing down the track, and moves as soon as the gas goes down', () => {
    const simulation = start()
    const car = read(simulation.frame)
    expect(ahead(car.along, trackConfig.halfStraight)).toBeCloseTo(trackConfig.start.beforeLine, 1)
    expect(car.pointing).toBeCloseTo(0, 2)
    expect(drive(simulation, 0.5, () => ({ gas: 1 })).speed).toBeGreaterThan(0.5)
  })

  it('weighs 646 kg on its four tires and stands still when left alone', () => {
    const simulation = start()
    const before = read(simulation.frame)
    const after = drive(simulation, 6, () => ({}))
    expect(totalLoad(simulation) / 9.81).toBeGreaterThan(646 * 0.98)
    expect(totalLoad(simulation) / 9.81).toBeLessThan(646 * 1.02)
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.5)
    expect(after.speed).toBeLessThan(0.1)
  })

  it('makes about 900 hp at its best', () => {
    const { torque } = carConfig.driveline
    const kilowatts = torque.map(([rpm, newtonMetres]) => (newtonMetres * rpm * 2 * Math.PI) / 60 / 1000)
    expect(Math.max(...kilowatts) / 0.7457).toBeGreaterThan(870)
    expect(Math.max(...kilowatts) / 0.7457).toBeLessThan(930)
  })

  it('has one rear axle, no gears and 11 inches of stagger', () => {
    const [, , left, right] = carConfig.wheels
    expect((2 * Math.PI * (right.radius - left.radius)) / 0.0254).toBeCloseTo(11, 0)
    const simulation = start()
    const ratios: number[] = []
    drive(simulation, 20, follow(8.5, 40), (_, { car }) => {
      expect(car.wheels[2].spinSpeed).toBe(car.wheels[3].spinSpeed)
      // Below 2,600 rpm the engine you hear may be idling instead.
      if (car.wheels[3].spinSpeed > 36) ratios.push(car.engineRpm / car.wheels[3].spinSpeed)
      return false
    })
    expect(ratios.length).toBeGreaterThan(500)
    expect(Math.max(...ratios) / Math.min(...ratios)).toBeLessThan(1.001)
  })

  it('is pressed down harder by the wings the faster it goes', () => {
    /** Load beyond the car's own weight in the middle of the front straight, where the banking stays the same. */
    const wingLoad = (speed: number): { speed: number; load: number } => {
      const simulation = start()
      driveTo(simulation, trackConfig.halfStraight - 6, { speed })
      const loads: number[] = []
      const car = drive(simulation, 2, follow(8.5, speed), (now) => {
        loads.push(totalLoad(simulation))
        return now.x > 6
      })
      return { speed: car.speed, load: loads.reduce((sum, load) => sum + load, 0) / loads.length - 646 * 9.81 }
    }
    const slow = wingLoad(13)
    const fast = wingLoad(24)
    expect(slow.load).toBeGreaterThan(0)
    expect(fast.speed / slow.speed).toBeGreaterThan(1.4)
    // It grows faster than the speed does.
    expect(fast.load / slow.load).toBeGreaterThan(1.2 * (fast.speed / slow.speed))
  })

  it('gives stronger left-turn side bite and blankets downforce in a right slide on the asymmetrical top wing', async () => {
    const { topWing, wingForce } = await import('../src/core/car/wings')
    const straight = wingForce(topWing, 30, 0, 1, { left: 0, down: 0, back: 0 })
    const leftSlide = wingForce(topWing, 30, -8, 1, { left: 0, down: 0, back: 0 })
    const rightSlide = wingForce(topWing, 30, 8, 1, { left: 0, down: 0, back: 0 })
    expect(leftSlide.down).toBeCloseTo(straight.down, 6)
    expect(rightSlide.down).toBeLessThan(leftSlide.down * 0.9)
    expect(leftSlide.left).toBeGreaterThan(Math.abs(rightSlide.left) * 1.1)
  })

  it('drives exactly the same way twice from the same seed and inputs', () => {
    const history = (seed: number): string => {
      const simulation = start({ seed })
      const input = createDriverInput()
      const picture: unknown[] = []
      for (let i = 0; i < 20 / STEP; i++) {
        input.steer = Math.sin(i / 97)
        input.keys.left = i % 400 > 330
        input.gas = i % 300 < 200 ? 0.8 : 0
        input.brake = i % 700 > 660 ? 1 : 0
        simulation.step(input)
        if (!everyNumberIsReal(simulation.frame)) throw new Error(`not a real number in step ${i}`)
        if (i % 10 === 0) picture.push(structuredClone(simulation.frame))
      }
      expect(simulation.recoveries).toBe(0)
      return JSON.stringify(picture)
    }
    expect(history(5)).toBe(history(5))
    expect(history(5)).not.toBe(history(6))
  })
})

/** Where the first turn begins, in metres around the lap. */
const TURN_ONE = 2 * trackConfig.halfStraight
/** The back straight, which a drive from the start reaches in half a lap. Its middle, and the turn after it. */
const BACK_MIDDLE = LAP_LENGTH / 2 + trackConfig.halfStraight
const TURN_THREE = LAP_LENGTH / 2 + TURN_ONE

describe('how it slides', () => {
  it('steps the back out further on a lift than on steady gas when turning in (AC-1.3)', () => {
    for (const speed of [16, 20, 24]) {
      const biggestSlide = (lift: boolean): number => {
        const simulation = start()
        const gas: number[] = []
        driveTo(simulation, TURN_THREE - 65, { speed })
        drive(simulation, 0.5, follow(8.5, speed), () => {
          gas.push(simulation.frame.car.throttle)
          return false
        })
        const steady = gas.reduce((sum, value) => sum + value, 0) / gas.length
        let most = 0
        drive(simulation, 1.2, () => ({ steer: 0.7, gas: lift ? 0 : steady }), (car) => {
          most = Math.max(most, car.slide)
          return false
        })
        return most * DEGREES
      }
      expect(biggestSlide(true), `at ${speed} m/s`).toBeGreaterThan(biggestSlide(false) + 1)
    }
  })

  it('does not whip from one slide into the other when a player on the keys catches a slide (AC-1.8)', () => {
    for (const speed of [12, 18, 24]) {
      for (const gas of [0.5, 1]) {
        const simulation = start()
        driveTo(simulation, BACK_MIDDLE + 20, { out: 12, speed })
        const input = createDriverInput()
        input.gas = gas
        const slides = { out: 0, back: 0 }
        // Left for too long, then right to catch it, then hands off.
        for (let time = 0; time < 1.8; time += STEP) {
          input.keys.left = time < 0.6
          input.keys.right = time >= 0.6 && time < 1.1
          simulation.step(input)
          const slide = read(simulation.frame).slide * DEGREES
          slides.out = Math.max(slides.out, slide)
          slides.back = Math.max(slides.back, -slide)
        }
        expect(slides.out, 'the slide itself stays').toBeGreaterThan(12)
        expect(slides.back, `at ${speed} m/s on ${gas} gas`).toBeLessThan(0.45 * slides.out)
      }
    }
  })

  it('corners at least 1.3 times harder at 32 m/s than at 12, on the same dirt (AC-1.6)', () => {
    const hardestTurn = (speed: number): number => {
      let best = 0
      for (const steer of [0.2, 0.35, 0.5, 0.75, 1]) {
        const simulation = start()
        driveTo(simulation, BACK_MIDDLE, { out: 12, speed })
        const path: { going: number; speed: number }[] = []
        drive(simulation, 1.2, () => ({ steer, gas: 0.15 }), (now, { car: { wheels } }) => {
          if (!wheels.every((wheel) => wheel.surface === 'slick') || now.along > TURN_THREE) return true
          path.push(now)
          return false
        })
        for (let i = 24; i < path.length; i++) best = Math.max(best, ((path[i]!.going - path[i - 24]!.going) / 0.2) * path[i]!.speed)
      }
      return best
    }
    const slow = hardestTurn(12)
    expect(slow).toBeGreaterThan(3)
    expect(hardestTurn(32) / slow).toBeGreaterThan(1.3)
  })

  describe('too much gas while slow (AC-1.7)', () => {
    it.each([3, 6, 9, 11, 14])('slides but does not spin on default settings, gas and left held for 1.5 s from %s m/s', (speed) => {
      for (const along of [70, TURN_ONE + 60, BACK_MIDDLE]) {
        const simulation = start()
        driveTo(simulation, along, { speed })
        let most = 0
        holdKeys(simulation, 1.5, { gas: true, left: true }, (car, { car: { scrape } }) => {
          most = Math.max(most, Math.abs(car.slide) * DEGREES)
          expect(scrape, 'nothing in the way').toBe(0)
        })
        expect(most, `at ${along} m`).toBeGreaterThan(12)
        expect(most, `at ${along} m`).toBeLessThan(50)
        // Letting go of the steering must not lose the car either, with the gas still down. A marker tire may turn it around.
        const spun = spinWatch()
        holdKeys(simulation, 1, { gas: true }, (car, { car: { scrape }, events }) => {
          if (scrape > 0 || events.some(({ type }) => type === 'hit')) return true
          expect(spun(car), `at ${along} m, after letting go`).toBe(false)
        })
      }
    })

    it('slides no more when it leaves a stop than on a fresh Drive, gas and left held', () => {
      const biggestSlide = (simulation: Simulation): number => {
        let most = 0
        holdKeys(simulation, 3, { gas: true, left: true }, (car, { car: { scrape }, events }) => {
          if (scrape > 0 || events.some(({ type }) => type === 'hit')) return true
          most = Math.max(most, Math.abs(car.slide) * DEGREES)
        })
        return most
      }
      const fresh = biggestSlide(start())
      expect(fresh).toBeGreaterThan(20)
      expect(fresh).toBeLessThan(40)
      for (const along of [10, 30, BACK_MIDDLE - 32, BACK_MIDDLE - 12]) {
        for (const brake of [0.12, 1]) {
          const simulation = start()
          driveTo(simulation, along, { speed: 6 })
          expect(drive(simulation, 8, () => ({ brake }), (car) => car.speed < 0.05).speed).toBeLessThan(0.05)
          expect(biggestSlide(simulation), `after ${brake} brake at ${along} m`).toBeLessThan(fresh + 5)
        }
      }
    })

    it('launches straight on full gas without spinning out even with steering help turned down', () => {
      for (const steeringHelp of [0, 0.2, 0.4]) {
        const simulation = start({ steeringHelp })
        const spun = spinWatch()
        let biggest = 0
        let touched = false
        const last = drive(simulation, 3, () => ({ gas: 1 }), (car, { car: { scrape }, events }) => {
          biggest = Math.max(biggest, Math.abs(car.slide) * DEGREES)
          touched ||= scrape > 0 || events.some(({ type }) => type === 'hit')
          return touched || spun(car)
        })
        expect(touched, `at ${steeringHelp} help, stays off the wall`).toBe(false)
        expect(spun(last), `at ${steeringHelp} help, does not spin`).toBe(false)
        expect(biggest, `at ${steeringHelp} help, slide stays small`).toBeLessThan(15)
        expect(last.speed, `at ${steeringHelp} help, accelerates cleanly`).toBeGreaterThan(20)
      }
    })

    it('holds a steady slide at full throttle without spinning across tacky, slick, and loose dirt at 0% help', () => {
      const surfaces = [
        { name: 'tacky', out: 3.5 },
        { name: 'slick', out: 9.0 },
        { name: 'loose', out: 14.5 },
      ]
      for (const { name, out } of surfaces) {
        for (const steer of [0.5, 1.0]) {
          const simulation = start({ steeringHelp: 1 })
          driveTo(simulation, BACK_MIDDLE - 10, { out, speed: 22 })
          simulation.steeringHelp = 0
          let biggestClean = 0
          let offTrack = false
          drive(simulation, 2.0, () => ({ steer, gas: 1 }), (car, frame) => {
            if (frame.car.scrape > 0 || frame.events.some((e) => e.type === 'hit') || car.out < -1) offTrack = true
            if (!offTrack) biggestClean = Math.max(biggestClean, Math.abs(car.slide) * DEGREES)
            return offTrack
          })
          expect(biggestClean, `${name} steer=${steer} at 0% help never spins`).toBeLessThan(55)
        }
      }
    })

    it('holds part-throttle steady left through corners without spinning at 0% steering help', () => {
      for (const gas of [0.3, 0.5, 0.7, 0.8]) {
        for (const steer of [0.3, 0.5, 0.7]) {
          // 18 -> 50 mph near the outside wall (loose cushion)
          const simulation = start({ steeringHelp: 0 })
          driveTo(simulation, BACK_MIDDLE - 20, { out: 14.5, speed: 8 })
          let biggestClean = 0
          let offTrack = false
          drive(simulation, 3.0, () => ({ gas, steer }), (car, frame) => {
            if (frame.car.scrape > 0 || frame.events.some((e) => e.type === 'hit') || car.out < -1) offTrack = true
            if (!offTrack) biggestClean = Math.max(biggestClean, Math.abs(car.slide) * DEGREES)
            return false
          })
          expect(biggestClean, `0% help gas=${gas} steer=${steer} near outside wall`).toBeLessThan(65)
        }
      }
    })
  })

  it('drives differently with more or less steering help, at once (AC-1.9)', () => {
    const path = (from: number, later: number): string[] => {
      const simulation = start({ steeringHelp: from })
      const places: string[] = []
      let steps = 0
      drive(simulation, 6, () => ({ gas: 0.8, steer: Math.sin(steps / 60) }), (car) => {
        if (++steps === 360) simulation.steeringHelp = later
        places.push(`${car.x} ${car.z} ${car.pointing}`)
        return false
      })
      return places
    }
    const kept = path(1, 1)
    const changed = path(1, 0)
    expect(changed.slice(0, 360)).toEqual(kept.slice(0, 360))
    expect(changed[400]).not.toBe(kept[400])
    expect(path(0.5, 0.5).at(-1)).not.toBe(kept.at(-1))
  })

  it('grips best at the bottom, less in the middle, and differently again in the loose dirt (AC-1.11)', () => {
    const hardestTurn = (out: number, surface: string): number => {
      let best = 0
      for (const steer of [0.3, 0.5, 0.75, 1]) {
        const simulation = start()
        driveTo(simulation, BACK_MIDDLE + 2, { out, speed: 14 })
        const path: { going: number; speed: number }[] = []
        drive(simulation, 1.2, () => ({ steer, gas: 0.1 }), (now, { car: { wheels } }) => {
          if (!wheels.every((wheel) => wheel.surface === surface)) return path.length > 0
          path.push(now)
          return false
        })
        for (let i = 24; i < path.length; i++) best = Math.max(best, ((path[i]!.going - path[i - 24]!.going) / 0.2) * path[i]!.speed)
      }
      return best
    }
    const tacky = hardestTurn(5.2, 'tacky')
    const slick = hardestTurn(12.4, 'slick')
    const loose = hardestTurn(16, 'loose')
    expect(tacky).toBeGreaterThan(slick * 1.05)
    expect(loose).toBeLessThan(tacky)
    expect(Math.abs(loose / slick - 1)).toBeGreaterThan(0.03)
  })
})

it('does not snap into a spin when a turn is let go mid-slide, with no steering help', () => {
  const simulation = newDrive({ steeringHelp: 0 })
  driveTo(simulation, 60, { speed: 20, out: 7 })
  holdKeys(simulation, 0.5, { gas: true, left: true })
  let maxSlide = 0
  let maxSnapBack = 0
  holdKeys(simulation, 1.2, { gas: true }, (car, frame) => {
    if (car.out < 0 || frame.events.some((e) => e.type === 'hit')) return true
    maxSlide = Math.max(maxSlide, car.slide * DEGREES)
    maxSnapBack = Math.max(maxSnapBack, -car.slide * DEGREES)
  })
  expect(maxSlide).toBeLessThan(55)
  expect(maxSnapBack).toBeLessThan(15)
  simulation.dispose()
})

it('keeps brief key taps small and controlled at 0% and 10% steering help', () => {
  for (const steeringHelp of [0, 0.1]) {
    for (const side of ['left', 'right'] as const) {
      const base = start({ steeringHelp })
      driveTo(base, BACK_MIDDLE - 40, { out: 9, speed: 25 })
      holdKeys(base, 0.5, { gas: true })
      const plain: number[] = []
      holdKeys(base, 1, { gas: true }, (car) => void plain.push(car.out))

      const tapped = start({ steeringHelp })
      driveTo(tapped, BACK_MIDDLE - 40, { out: 9, speed: 25 })
      holdKeys(tapped, 0.5, { gas: true })
      let biggestSlide = 0
      let biggestMove = 0
      let i = 0
      holdKeys(
        tapped,
        1,
        (time) => ({ gas: true, [side]: time < 0.1 - STEP / 2 }),
        (car) => {
          biggestSlide = Math.max(biggestSlide, Math.abs(car.slide) * DEGREES)
          biggestMove = Math.max(biggestMove, (plain[i++]! - car.out) * (side === 'left' ? 1 : -1))
        },
      )
      expect(biggestSlide, `help=${steeringHelp} ${side} slide`).toBeLessThan(6)
      expect(biggestMove, `help=${steeringHelp} ${side} move`).toBeGreaterThan(0.02)
      expect(biggestMove, `help=${steeringHelp} ${side} move`).toBeLessThan(0.75)
    }
  }
})
