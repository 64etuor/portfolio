// 서울의 지금 날씨 — 작업실 창 밖 · 시계가 쓴다. Open-Meteo(키 없음)를 서버에서 받아 10분씩 캐시한다
// (방문자 브라우저가 바깥 서비스에 직접 닿지 않고, 요청이 몰려도 바깥으론 10분에 한 번).
const URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,weather_code,cloud_cover&timezone=Asia%2FSeoul'

export const revalidate = 600

export async function GET() {
  try {
    const r = await fetch(URL, { next: { revalidate: 600 }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) throw new Error(String(r.status))
    const { current: c } = (await r.json()) as { current: { temperature_2m: number; weather_code: number; cloud_cover: number } }
    return Response.json(
      { code: c.weather_code, cloud: c.cloud_cover, temp: c.temperature_2m },
      { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800' } },
    )
  } catch {
    // 못 받으면 맑은 창 그대로(클라이언트가 null 로 받는다)
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
