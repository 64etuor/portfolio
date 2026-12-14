// LP 바늘이 닿는 순간과 판의 표면음. 음원과 분리해 날씨가 바뀌어도 바늘은 같은 홈을 탄다.
export const RUN_IN = 0.95

/** 33⅓ rpm에서 한 바퀴는 1.8초. 같은 흠집이 돌아오는 소리 위에 작은 먼지 소리를 흩뿌린다. */
export function vinylSamples(rate: number, intro: boolean) {
  const seconds = intro ? RUN_IN : 1.8 * 7
  const samples = new Float32Array(Math.round(rate * seconds))
  let seed = intro ? 17 : 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // 고역이 거칠게 쏘지 않도록 두 저역 통과 필터의 차로 바늘이 긁는 대역만 남긴다.
  const high = 1 - Math.exp((-2 * Math.PI * 6200) / rate)
  const low = 1 - Math.exp((-2 * Math.PI * 460) / rate)
  let fast = 0
  let slow = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const white = random() * 2 - 1
    fast += high * (white - fast)
    slow += low * (white - slow)
    const hiss = intro ? 0.055 * (1 - t / seconds) : 0.013 + 0.003 * Math.sin((2 * Math.PI * t) / 1.8)
    samples[i] = (fast - slow) * hiss
  }
  const tick = (at: number, strength: number, decay: number) => {
    const start = Math.round(at * rate)
    const hz = 900 + random() * 2800
    for (let j = 0; j < rate * decay * 7 && start + j < samples.length; j++) {
      const t = j / rate
      samples[start + j] += strength * Math.exp(-t / decay) * (0.62 * Math.sin(2 * Math.PI * hz * t) + 0.38 * (2 * random() - 1))
    }
  }
  for (let i = 0; i < seconds * (intro ? 48 : 18); i++) {
    const at = random() * seconds
    tick(at, (0.023 + random() ** 4 * 0.15) * (intro ? 1.5 * (1 - at / seconds) : 1), 0.0004 + random() * 0.002)
  }
  if (intro) {
    // 카트리지가 닿는 낮은 ‘툭’, 짧게 한 번 더 튀고 바깥 홈으로 들어간다.
    for (let i = 0; i < rate * 0.24; i++) {
      const t = i / rate
      samples[i] += 0.39 * Math.sin(2 * Math.PI * (79 * t + 1.2 * (1 - Math.exp(-65 * t)))) * Math.exp(-34 * t)
    }
    tick(0.002, 0.49, 0.005)
    tick(0.046, 0.23, 0.003)
    tick(0.32, 0.15, 0.002)
  } else {
    for (let i = 0; i < 7; i++) tick(i * 1.8 + 0.4, 0.1, 0.0018)
  }
  return samples
}
