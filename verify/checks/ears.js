// Runs in the page before the game. Listens to what the game plays: the whole mix and each kind of sound by itself.
// It follows the browser's own audio calls, so it needs nothing from the game. window.__clock = 30 makes the audio clock run
// 30 times too fast, to see half an hour of what gets lined up in a minute; the sound itself is then meaningless.
(() => {
  const names = new WeakMap() // ArrayBuffer or AudioBuffer -> file name
  const into = new Map() // node -> the nodes feeding it
  const starts = []
  const base = url => decodeURIComponent(new URL(url, location.href).pathname.split('/').pop()).replace(/(-[\w-]{8})?\.\w+$/, '')
  let reading = null // the file whose samples the game is reading right now, for buffers it makes out of them

  const arrayBuffer = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function () { const data = await arrayBuffer.call(this); names.set(data, base(this.url)); return data }
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (data, good, bad) {
    const name = names.get(data) ?? 'a file'
    return decode.call(this, data, buffer => { names.set(buffer, name); good?.(buffer) }, bad).then(buffer => { names.set(buffer, name); return buffer })
  }
  for (const name of ['getChannelData', 'copyFromChannel']) {
    const original = AudioBuffer.prototype[name]
    AudioBuffer.prototype[name] = function (...args) {
      if (names.has(this)) { reading = names.get(this); setTimeout(() => { reading = null }) } else if (reading) names.set(this, reading)
      return original.apply(this, args)
    }
  }
  const copyTo = AudioBuffer.prototype.copyToChannel
  AudioBuffer.prototype.copyToChannel = function (...args) { if (!names.has(this) && reading) names.set(this, reading); return copyTo.apply(this, args) }

  const connect = AudioNode.prototype.connect, disconnect = AudioNode.prototype.disconnect
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioNode) { if (!into.has(to)) into.set(to, new Set()); into.get(to).add(this) }
    return connect.call(this, to, ...rest)
  }
  AudioNode.prototype.disconnect = function (...args) {
    for (const [to, from] of into) if (!args.length || typeof args[0] === 'number' || args[0] === to) from.delete(this)
    return disconnect.apply(this, args)
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, length) {
    starts.push({ name: names.get(this.buffer) ?? 'made', at: Math.max(when, this.context.currentTime), offset, length: length ?? (this.buffer?.duration ?? 0) - offset, rate: this.playbackRate.value, loop: this.loop, now: performance.now() })
    return start.call(this, when, offset, ...(length === undefined ? [] : [length]))
  }
  const clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')
  if (window.__clock) Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return clock.get.call(this) * window.__clock } })

  const kind = node => node instanceof AudioBufferSourceNode ? names.get(node.buffer) ?? 'made' : node instanceof AudioScheduledSourceNode ? 'tone' : node instanceof AudioWorkletNode && !into.get(node)?.size ? 'worklet' : null
  /** Kinds of sound that reach a node. */
  const kinds = (node, seen = new Set()) => {
    if (seen.has(node)) return new Set()
    seen.add(node)
    const own = kind(node)
    return new Set([...(own ? [own] : []), ...[...into.get(node) ?? []].flatMap(from => [...kinds(from, seen)])])
  }
  const destination = () => [...into.keys()].find(node => node instanceof AudioDestinationNode && !(node.context instanceof OfflineAudioContext))
  /** Splits the mix where different kinds of sound come together. Each stem has the nodes between it and the speakers. */
  const stems = () => {
    const found = [], walk = (node, after) => {
      const feeding = [...into.get(node) ?? []], heard = kinds(node)
      if (heard.size === 0) return
      if (heard.size === 1 || !feeding.length) { found.push({ node, after, kinds: [...heard] }); return }
      for (const from of feeding) walk(from, [node, ...after])
    }
    const end = destination()
    if (end) for (const from of [...into.get(end)]) walk(from, [])
    // One kind of sound may come in by several ways: put them together.
    const groups = new Map()
    for (const item of found) { const key = item.kinds.join('+'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item) }
    return groups
  }
  /** What a gain, filter or pan on the way does to the level, near 500 Hz. */
  const factor = nodes => nodes.reduce((product, node) => {
    if (node instanceof GainNode) return product * node.gain.value
    if (node instanceof BiquadFilterNode) { const out = new Float32Array(1); node.getFrequencyResponse(new Float32Array([500]), out, new Float32Array(1)); return product * out[0] }
    return product
  }, 1)

  const WORKLET = `registerProcessor('verifier-ears', class extends AudioWorkletProcessor {
    constructor() { super(); this.on = true; this.port.onmessage = () => { this.on = false } }
    process(inputs) { this.port.postMessage({ at: currentFrame, data: inputs.map(input => input[0] ? Float32Array.from(input[0]) : null) }); return this.on }
  })`
  let tape = null
  window.__ears = {
    starts, kinds: () => [...stems().keys()], rate: () => destination()?.context.sampleRate, state: () => destination()?.context.state,
    /** Starts recording the mix and every stem. Call it once all sounds have been set up. */
    async start() {
      const end = destination(), context = end.context, groups = stems(), ways = [...groups].flatMap(([name, list]) => list.map(item => ({ name, ...item })))
      await context.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })))
      const ear = new AudioWorkletNode(context, 'verifier-ears', { numberOfInputs: ways.length + 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' })
      const all = [], samples = []
      ear.port.onmessage = ({ data }) => all.push(data)
      for (const from of [...into.get(end)]) connect.call(from, ear, 0, 0)
      ways.forEach((way, i) => connect.call(way.node, ear, 0, i + 1))
      connect.call(ear, context.destination) // silent, but keeps it running
      const timer = setInterval(() => {
        const race = window.__game?.race
        samples.push({ at: clock.get.call(context), screen: window.__game.state.screen, factors: ways.map(way => factor(way.after)),
          ...(race ? { rpm: race.car.engineRpm, gas: race.car.throttle, speed: race.car.speed, slide: race.car.slideAngle, scrape: race.car.scrape, slip: Math.max(...race.car.wheels.map(wheel => wheel.slip)) } : {}) })
      }, 20)
      tape = { ear, all, samples, ways, timer, rate: context.sampleRate }
      return ways.map(way => way.name)
    },
    /** Ends the recording. pack(0) is the mix, pack(1) the first stem: fetched one by one, all at once is too much for one message. */
    stop() {
      const { ear, all, samples, ways, timer, rate } = tape
      clearInterval(timer)
      ear.port.postMessage('stop')
      const first = all[0].at, length = all.at(-1).at + 128 - first
      this.pack = index => {
        const whole = new Float32Array(length)
        for (const block of all) if (block.data[index] && block.at - first < length) whole.set(block.data[index], block.at - first)
        const bytes = new Uint8Array(whole.buffer)
        let text = ''
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
        return btoa(text)
      }
      return { from: first / rate, rate, names: ways.map(way => way.name), samples }
    },
  }
})()
