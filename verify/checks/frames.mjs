// Frame time sums for AC-0.14.
export const LIMIT = 30

/** Longest run of half seconds that are each under the limit, tried from every tenth of a second. */
export function longestSlow(times) {
  const end = times.at(-1) - times[0]
  const framesAt = ms => { // frames drawn by this moment, counting part of the frame in progress
    const time = times[0] + ms
    let low = 0, high = times.length - 1
    while (high - low > 1) times[(low + high) >> 1] <= time ? low = (low + high) >> 1 : high = (low + high) >> 1
    return low + (time - times[low]) / (times[high] - times[low])
  }
  let longest = 0
  for (let offset = 0; offset < 500; offset += 100) {
    let run = 0
    for (let ms = offset; ms + 500 <= end; ms += 500) {
      const fps = (framesAt(ms + 500) - framesAt(ms)) * 2
      run = Math.round(fps * 10) / 10 < LIMIT ? run + 0.5 : 0
      longest = Math.max(longest, run)
    }
  }
  return longest
}
export function summary(times) {
  const frames = times.slice(1).map((time, i) => time - times[i])
  const worst = frames.toSorted((a, b) => b - a).slice(0, Math.max(1, Math.round(frames.length / 100)))
  return {
    average: +(frames.length / ((times.at(-1) - times[0]) / 1000)).toFixed(1), slowest1: +(1000 / (worst.reduce((sum, value) => sum + value, 0) / worst.length)).toFixed(1),
    longestMs: +worst[0].toFixed(1), slowSeconds: +longestSlow(times).toFixed(1), frames: frames.length,
  }
}
