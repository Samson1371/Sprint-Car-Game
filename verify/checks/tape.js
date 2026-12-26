// Runs in the page before the game. Keeps what window.__game.race showed at every drawn frame, to be read afterwards.
(() => {
  let rows = null
  const tick = now => {
    const game = window.__game, race = game?.race
    if (rows) {
      const { state } = game
      rows.push(race ? {
        now, screen: state.screen, view: state.raceCamera, p: [race.car.position.x, race.car.position.y, race.car.position.z], q: [race.car.rotation.x, race.car.rotation.y, race.car.rotation.z, race.car.rotation.w],
        v: [race.car.velocity.x, race.car.velocity.y, race.car.velocity.z], speed: race.car.speed, slide: race.car.slideAngle, steer: race.car.steer, gas: race.car.throttle, brake: race.car.brake, rpm: race.car.engineRpm, scrape: race.car.scrape,
        lap: { ...race.lap }, wheels: race.car.wheels.map(wheel => [wheel.angle, wheel.travel, wheel.slip]), events: race.events.map(event => event.type),
      } : { now, screen: state.screen, none: true })
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.__tape = { start() { rows = [] }, stop() { const got = rows ?? []; rows = null; return got } }
})()
