import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { PROFILE } from '@content/index'

// 링크 미리보기 카드. Node 런타임 · 동적 데이터 없음 → 빌드 때 한 번 그려 정적 파일이 된다.
// 글꼴은 src/app/_og-fonts(woff, KS X 1001 한글) — 렌더러가 woff2 를 못 읽는다. 문구에 그 밖의 한글을 쓰면 README 대로 다시 자른다.
export const alt = `${PROFILE.identity.name} · Portfolio`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const font = (file: string) => readFile(join(process.cwd(), 'src/app/_og-fonts', file))

export default async function OpengraphImage() {
  const [regular, bold] = await Promise.all([font('Pretendard-Regular.og.woff'), font('Pretendard-Bold.og.woff')])
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px',
        background: '#050505',
        color: '#f5f5f0',
        fontFamily: 'Pretendard',
      }}
    >
      <div style={{ fontSize: 32, letterSpacing: 8, color: '#9aa0a6' }}>PORTFOLIO</div>
      <div style={{ fontSize: 120, fontWeight: 700, marginTop: 16 }}>{PROFILE.identity.nameEn}</div>
      {/* 자식이 여럿이면 렌더러가 display 를 요구한다 — 한 문자열로 */}
      <div style={{ fontSize: 40, marginTop: 24, color: '#c8cdd2', lineHeight: 1.4, wordBreak: 'keep-all' }}>{`${PROFILE.identity.name} · ${PROFILE.identity.tagline}`}</div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Pretendard', data: regular, weight: 400, style: 'normal' },
        { name: 'Pretendard', data: bold, weight: 700, style: 'normal' },
      ],
    },
  )
}
