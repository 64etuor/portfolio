// MX 청축의 클릭 재킷, 바닥에 닿는 키캡, 복귀하는 스프링을 짧은 충격음으로 합성한다.
export function switchWave(rate: number, up: boolean) {
  const samples = new Float32Array(Math.ceil(rate * 0.14))
  function impulse(delay: number, gain: number, modes: number[][]) {
    const start = Math.round(delay * rate)
    let previous = 0
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / rate
      const noise = Math.random() * 2 - 1
      let v = (noise - previous) * 0.42 * Math.exp(-t * 820)
      previous = noise
      for (const [hz, amp, decay] of modes) {
        v += amp * Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * decay)
      }
      samples[i] += gain * v
    }
  }
  if (up) {
    impulse(0, 0.31, [
      [1740, 0.42, 310],
      [3480, 0.34, 440],
      [4940, 0.18, 520],
    ])
    impulse(0.007, 0.32, [
      [780, 0.47, 150],
      [1290, 0.36, 195],
      [2660, 0.22, 280],
      [4150, 0.07, 53],
    ])
  } else {
    impulse(0, 0.44, [
      [2170, 0.34, 320],
      [3840, 0.42, 420],
      [5840, 0.27, 590],
    ])
    impulse(0.002, 0.2, [
      [3120, 0.53, 490],
      [4750, 0.23, 450],
    ])
    impulse(0.011, 0.48, [
      [318, 0.28, 100],
      [615, 0.45, 140],
      [1030, 0.27, 184],
      [1970, 0.24, 235],
      [3560, 0.08, 65],
    ])
  }
  return samples
}

export function createSwitchSound() {
  let context: AudioContext | undefined
  let sounds: AudioBuffer[] = []
  function play() {
    if (!window.AudioContext) return
    try {
      if (!context) {
        const ac = (context = new AudioContext({ latencyHint: 'interactive' }))
        sounds = [false, true].map((up) => {
          const wave = switchWave(ac.sampleRate, up)
          const buffer = ac.createBuffer(1, wave.length, ac.sampleRate)
          buffer.copyToChannel(wave, 0)
          return buffer
        })
      }
      if (context.state === 'suspended') void context.resume().catch(() => {})
      const pitch = 0.97 + Math.random() * 0.06
      const start = context.currentTime
      for (const [i, buffer] of sounds.entries()) {
        const source = context.createBufferSource()
        source.buffer = buffer
        source.playbackRate.value = pitch
        source.connect(context.destination)
        source.start(start + i * 0.1)
      }
    } catch {
      // 오디오를 차단한 환경에서도 키와 화면은 동작한다.
    }
  }
  return {
    play,
    dispose() {
      void context?.close().catch(() => {})
    },
  }
}
