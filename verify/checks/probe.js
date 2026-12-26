// Runs in the page before the game. Watches the graphics and audio calls the game makes, so camera
// position, draw calls and loudness come from my own reading and not from the game's test hook.
// Never load this during a frame rate test.
(() => {
  const programs = new WeakMap()
  const locations = new WeakMap()
  const WATCHED = ['projectionMatrix', 'modelViewMatrix']
  let current = null
  let target = null
  let draws = []
  let last = []
  const contexts = []

  const dataOf = program => {
    if (!programs.has(program)) programs.set(program, {})
    return programs.get(program)
  }
  const wrap = (proto, name, before, after) => {
    const original = proto[name]
    proto[name] = function (...args) {
      before?.call(this, args)
      const result = original.apply(this, args)
      after?.call(this, args, result)
      return result
    }
  }
  const gl = WebGL2RenderingContext.prototype
  wrap(gl, 'useProgram', args => { current = args[0] })
  wrap(gl, 'bindFramebuffer', args => { if (args[0] !== 0x8CA8) target = args[1] }) // not the read-only binding
  wrap(gl, 'getUniformLocation', null, (args, location) => {
    if (location && WATCHED.includes(args[1])) locations.set(location, { program: args[0], name: args[1] })
  })
  wrap(gl, 'uniformMatrix4fv', args => {
    const found = args[0] && locations.get(args[0])
    if (found) dataOf(found.program)[found.name] = Array.from(args[2]).slice(0, 16)
  })
  const drew = count => function (args) {
    const data = current ? dataOf(current) : {}
    draws.push({ canvas: this.canvas, triangles: args[0] === 4 ? count(args) / 3 : 0, points: args[0] === 0 ? count(args) : 0, target, p: data.projectionMatrix, mv: data.modelViewMatrix })
  }
  wrap(gl, 'drawElements', drew(args => args[1]))
  wrap(gl, 'drawArrays', drew(args => args[2]))
  wrap(gl, 'drawRangeElements', drew(args => args[3]))
  wrap(gl, 'drawElementsInstanced', drew(args => args[1] * args[4]))
  wrap(gl, 'drawArraysInstanced', drew(args => args[2] * args[3]))
  wrap(gl, 'getExtension', null, function (args, extension) {
    if (args[0] !== 'WEBGL_multi_draw' || !extension || extension.watched) return
    const canvas = { canvas: this.canvas }
    const total = (list, offset, count) => Array.from(list).slice(offset, offset + count).reduce((sum, value) => sum + value, 0)
    wrap(extension, 'multiDrawElementsWEBGL', all => drew(() => total(all[1], all[2], all[6])).call(canvas, all))
    wrap(extension, 'multiDrawArraysWEBGL', all => drew(() => total(all[3], all[4], all[5])).call(canvas, all))
    extension.watched = true
  })
  wrap(HTMLCanvasElement.prototype, 'getContext', null, function (args, context) {
    if (context instanceof WebGL2RenderingContext && !contexts.includes(context)) contexts.push(context)
  })
  const frame = () => {
    if (draws.length) last = draws
    draws = []
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  // The main picture is the perspective drawing, shaped like its canvas, with the most triangles.
  // Positions are kept as the camera sees them: three.js drops viewMatrix when a material has no use for it.
  // fresh: the picture just drawn, for comparing with the race state of the same moment.
  const camera = fresh => {
    const groups = new Map()
    for (const { p, mv, canvas, target, triangles } of fresh && draws.length ? draws : last) {
      if (!p || !mv || Math.abs(p[11] + 1) > 1e-3) continue
      if (Math.abs(p[5] / p[0] / (canvas.width / canvas.height) - 1) > 0.03) continue
      if (!groups.has(target)) groups.set(target, { p, triangles: 0, models: [] })
      const group = groups.get(target)
      group.triangles += triangles
      group.models.push(mv)
    }
    const best = [...groups.values()].sort((a, b) => b.triangles - a.triangles)[0]
    return best ? { fov: 2 * Math.atan(1 / best.p[5]) * 180 / Math.PI, models: best.models } : null
  }

  // Sound: everything that reaches the speakers also reaches a meter.
  const meters = new Map()
  const meter = context => {
    if (!meters.has(context)) {
      const analyser = context.createAnalyser()
      analyser.fftSize = 32768
      meters.set(context, analyser)
    }
    return meters.get(context)
  }
  wrap(AudioNode.prototype, 'connect', null, function (args) {
    if (args[0] instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) connect.call(this, meter(this.context))
  })
  const connect = AudioNode.prototype.connect
  const media = new Set()
  wrap(HTMLMediaElement.prototype, 'play', function () { media.add(this) })

  window.__probe = {
    camera,
    counts: () => ({ drawCalls: last.length, triangles: Math.round(last.reduce((sum, draw) => sum + draw.triangles, 0)), points: last.reduce((sum, draw) => sum + draw.points, 0) }),
    gpu: () => contexts.map(context => {
      const info = context.getExtension('WEBGL_debug_renderer_info')
      return context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER)
    }),
    buffers: () => contexts.map(context => [context.drawingBufferWidth, context.drawingBufferHeight]),
    lost: () => contexts.some(context => context.isContextLost()),
    audio: () => [...meters].map(([context, analyser]) => {
      const samples = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(samples)
      return { state: context.state, rms: Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length) }
    }),
    media: () => [...media].map(element => ({ paused: element.paused, volume: element.muted ? 0 : element.volume })),
  }
})()
