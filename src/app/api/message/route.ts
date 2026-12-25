// 작업실 전화기에 남긴 메시지 — 걸러서(lib/message/filter) 주인 메일로 보낸다(Resend).
// 봇(보이지 않는 칸을 채움 · 열자마자 보냄)에겐 받은 척만 하고, 사람이 잘못 쓴 글엔 까닭을 돌려준다.
// 환경 변수: RESEND_API_KEY(마켓플레이스 연결이 넣는다), MESSAGE_TO(받을 주소), MESSAGE_FROM(보내는 주소 — 인증한 도메인).
import { isEmail, judge, judgeReply } from '@/lib/message/filter'

/** 열고 나서 이보다 빨리 보내면 사람이 아니다 */
const MIN_FILL_MS = 2500
/** 한 곳(IP)에서 10분에 3통 — 인스턴스마다 따로 센다(완전하진 않지만 연타 · 단순 봇은 막는다) */
const WINDOW_MS = 10 * 60 * 1000
const PER_WINDOW = 3
const hits = new Map<string, number[]>()

function limited(ip: string, now: number) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= PER_WINDOW) return true
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return false
}

const json = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: Request) {
  // 다른 사이트에서 이 주소로 쏘는 것은 받지 않는다
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== req.headers.get('host')) return json({ error: 'origin' }, 403)

  let body: { message?: unknown; reply?: unknown; website?: unknown; elapsed?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad' }, 400)
  }
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const reply = typeof body.reply === 'string' ? body.reply.trim() : ''
  const elapsed = typeof body.elapsed === 'number' ? body.elapsed : 0

  // 봇 — 받은 척
  if (body.website || elapsed < MIN_FILL_MS) return json({ ok: true })

  const verdict = judge(message)
  if (!verdict.ok) return json({ error: verdict.reason }, 422)
  if (!judgeReply(reply)) return json({ error: 'reply' }, 422)

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (limited(ip, Date.now())) return json({ error: 'rate' }, 429)

  const key = process.env.RESEND_API_KEY
  const to = process.env.MESSAGE_TO
  if (!key || !to) return json({ error: 'unavailable' }, 503)

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MESSAGE_FROM || 'Desk phone <onboarding@resend.dev>',
      to: [to],
      subject: `전화기 메시지 — ${message.slice(0, 40).replace(/\s+/g, ' ')}`,
      text: `${message}\n\n— 답장 받을 곳: ${reply || '(비움)'}`,
      ...(isEmail(reply) ? { reply_to: reply } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  if (!r?.ok) return json({ error: 'send' }, 502)
  return json({ ok: true })
}
