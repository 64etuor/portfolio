// 창 밖 날씨 — 서울의 지금 날씨(Open-Meteo, /api/weather 가 10분씩 캐시)를 방이 쓰는 값으로 푼다.
// 방의 시계 · 낮밤과 같은 곳(서울)이라 방문자 위치를 묻지 않는다.

/** 방이 쓰는 날씨 — 모두 0‥1(storm 은 번개 유무) */
export interface Weather {
  /** 구름 덮인 정도 — 해 · 그림자가 약해지고 하늘이 잿빛으로 */
  cloud: number
  rain: number
  snow: number
  /** 안개 · 물기 — 먼 건물이 흐려진다 */
  fog: number
  storm: boolean
  /** 기온(°C) — 시계 아래 칸. 모르면 null */
  temp: number | null
}

export const CLEAR: Weather = { cloud: 0.15, rain: 0, snow: 0, fog: 0, storm: false, temp: null }

/** /api/weather 가 돌려주는 날 값 */
export interface WeatherRaw {
  code: number
  cloud: number
  temp: number
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))

/** WMO 날씨 코드 + 구름양(%) → 방의 값 */
export function fromRaw({ code, cloud, temp }: WeatherRaw): Weather {
  const w: Weather = { cloud: clamp(cloud / 100), rain: 0, snow: 0, fog: 0, storm: false, temp: Number.isFinite(temp) ? temp : null }
  const atLeast = (k: number) => (w.cloud = Math.max(w.cloud, k))
  if (code === 3) atLeast(0.92)
  else if (code === 45 || code === 48) {
    w.fog = 1
    atLeast(0.75)
  } else if (code >= 51 && code <= 57) {
    w.rain = 0.3
    w.fog = 0.3
    atLeast(0.9)
  } else if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    w.rain = ({ 61: 0.45, 80: 0.45, 63: 0.7, 81: 0.7, 65: 1, 82: 1 } as Record<number, number>)[code] ?? 0.6
    w.fog = 0.25 + 0.25 * w.rain
    atLeast(0.95)
  } else if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    w.snow = ({ 71: 0.45, 85: 0.45, 73: 0.7, 75: 1, 86: 1, 77: 0.3 } as Record<number, number>)[code] ?? 0.6
    w.fog = 0.2
    atLeast(0.9)
  } else if (code >= 95) {
    w.rain = 0.85
    w.fog = 0.35
    w.storm = true
    atLeast(1)
  }
  return w
}

/** 주소의 ?weather= — 시연 · 확인용으로 날씨를 못 박는다(clear · cloudy · fog · rain · snow · storm) */
export function weatherOverride(search: string): Weather | null {
  const q = new URLSearchParams(search).get('weather')
  const preset: Record<string, WeatherRaw> = {
    clear: { code: 0, cloud: 5, temp: NaN },
    cloudy: { code: 3, cloud: 95, temp: NaN },
    fog: { code: 45, cloud: 80, temp: NaN },
    rain: { code: 63, cloud: 100, temp: NaN },
    snow: { code: 73, cloud: 100, temp: NaN },
    storm: { code: 95, cloud: 100, temp: NaN },
  }
  return q && preset[q] ? fromRaw(preset[q]) : null
}

export async function fetchWeather(signal?: AbortSignal): Promise<Weather | null> {
  try {
    const r = await fetch('/api/weather', { signal })
    if (!r.ok) return null
    return fromRaw((await r.json()) as WeatherRaw)
  } catch {
    return null
  }
}
