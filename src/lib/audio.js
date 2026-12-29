let ctx = null
let enabled = true

function getCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function setAudioEnabled(value) {
  enabled = Boolean(value)
}

export function isAudioEnabled() {
  return enabled
}

function tone({ freq = 440, duration = 0.08, type = 'square', gain = 0.05, slide = 0 }) {
  if (!enabled) return
  const audio = getCtx()
  if (!audio) return
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, audio.currentTime)
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + duration)
  amp.gain.setValueAtTime(gain, audio.currentTime)
  amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration)
  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + duration)
}

export const sfx = {
  click() {
    tone({ freq: 520, duration: 0.05, gain: 0.03 })
  },
  hop() {
    tone({ freq: 340, duration: 0.07, type: 'triangle', gain: 0.045, slide: 80 })
  },
  bump() {
    tone({ freq: 140, duration: 0.08, type: 'square', gain: 0.04 })
  },
  start() {
    tone({ freq: 392, duration: 0.1, gain: 0.04 })
    setTimeout(() => tone({ freq: 523, duration: 0.12, gain: 0.04 }), 90)
  },
  win() {
    tone({ freq: 523, duration: 0.1, gain: 0.045 })
    setTimeout(() => tone({ freq: 659, duration: 0.1, gain: 0.045 }), 100)
    setTimeout(() => tone({ freq: 784, duration: 0.16, gain: 0.045 }), 200)
  },
  crash() {
    tone({ freq: 180, duration: 0.18, type: 'sawtooth', gain: 0.06, slide: -120 })
    setTimeout(() => tone({ freq: 90, duration: 0.22, type: 'square', gain: 0.05 }), 80)
  },
  achievement() {
    tone({ freq: 660, duration: 0.08, gain: 0.04 })
    setTimeout(() => tone({ freq: 880, duration: 0.14, gain: 0.04 }), 90)
  },
  button() {
    tone({ freq: 880, duration: 0.05, gain: 0.04 })
  },
  walk() {
    ;[0, 160, 320].forEach((delay) => setTimeout(() => tone({ freq: 1175, duration: 0.07, type: 'triangle', gain: 0.05 }), delay))
  },
  honk() {
    tone({ freq: 311, duration: 0.28, type: 'sawtooth', gain: 0.03 })
    tone({ freq: 392, duration: 0.28, type: 'sawtooth', gain: 0.03 })
  },
  bus() {
    tone({ freq: 220, duration: 0.12, type: 'triangle', gain: 0.04 })
    setTimeout(() => tone({ freq: 196, duration: 0.16, type: 'triangle', gain: 0.04 }), 120)
  },
}
