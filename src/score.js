import { Vector3 } from 'three'

// Original twelve-bar passacaglia. The bass repeats while the inner voices move.
const harmony = [
  [38, 53, 57, 64],
  [36, 52, 55, 62],
  [34, 50, 53, 60],
  [33, 49, 52, 58],
  [38, 50, 57, 65],
  [41, 48, 55, 64],
  [31, 50, 58, 62],
  [33, 49, 57, 64],
  [34, 53, 57, 62],
  [31, 50, 53, 58],
  [33, 49, 52, 57],
  [33, 52, 58, 61],
]
export function score() {
  let ctx,
    mix,
    source,
    strings,
    horn,
    next,
    beat = 0,
    timer,
    scene = 0,
    on = false
  const direction = new Vector3()
  function init() {
    ctx = new AudioContext()
    mix = ctx.createGain()
    mix.gain.value = 0
    mix.connect(ctx.destination)
    source = ctx.createPanner()
    source.refDistance = 8
    source.rolloffFactor = 0.45
    source.connect(mix)
    const wave = (partials) =>
      ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials))
    strings = wave([0, 1, 0.51, 0.34, 0.24, 0.15, 0.13, 0.08, 0.065, 0.035, 0.03, 0.02, 0.01])
    horn = wave([0, 1, 0.46, 0.32, 0.11, 0.071, 0.02])
  }
  function note(n, start, len, volume, wave, out = mix, detune = 0) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    if (wave) osc.setPeriodicWave(wave)
    osc.frequency.value = 440 * 2 ** ((n - 69) / 12)
    osc.detune.value = detune
    const attack = wave ? len * 0.22 : 0.014
    env.gain.setValueAtTime(0.0001, start)
    env.gain.linearRampToValueAtTime(volume, start + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, start + len)
    osc.connect(env).connect(out)
    osc.start(start)
    osc.stop(start + len)
  }
  function schedule() {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.03
    const pulse = [0.73, 0.66, 0.51, 0.78, 0.93, 0.63, 0.55, 0.71][scene]
    while (next < ctx.currentTime + 0.3) {
      const [bass, ...chord] = harmony[Math.floor(beat / 4) % 12]
      if (beat % 4 === 0) {
        note(bass, next, 6 * pulse, 0.23, horn)
        for (const key of chord)
          for (const detune of [-5, 4]) note(key, next, 7 * pulse, 0.055, strings, mix, detune)
        note(chord[2] + 12, next, 2.8, 0.085, null, source)
        note(chord[2] + 31, next, 1.4, 0.018, null, source)
      }
      if (beat % 2 === 0 || scene === 2 || scene === 6)
        note(chord[(beat * 5) % 3] + (beat % 3 === 0 ? 12 : 0), next, 2.5 * pulse, 0.067, horn)
      next += pulse
      beat++
    }
  }
  return {
    async toggle() {
      if (!ctx) init()
      await ctx.resume()
      on = !on
      mix.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.095)
      if (on) {
        next = ctx.currentTime + 0.04
        schedule()
        timer = setInterval(schedule, 120)
      } else clearInterval(timer)
      return on
    },
    update(camera, point, index) {
      scene = index
      if (!on) return
      camera.getWorldDirection(direction)
      const { listener } = ctx
      if (listener.positionX) {
        for (const k of ['X', 'Y', 'Z']) {
          listener['position' + k].value = camera.position[k.toLowerCase()]
          listener['forward' + k].value = direction[k.toLowerCase()]
          source['position' + k].value = point[k.toLowerCase()]
        }
      } else {
        listener.setPosition(...camera.position.toArray())
        listener.setOrientation(...direction.toArray(), 0, 1, 0)
        source.setPosition(...point.toArray())
      }
    },
  }
}
