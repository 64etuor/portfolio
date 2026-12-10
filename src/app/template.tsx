'use client'

// 라우트 전환 — 작업실 셸이 맡는다.
//  - 페이지(물건)로 들어갈 때: DeskShell 이 #main 을 손에 들려 올라오듯 띄운다.
//  - 페이지에서 작업실로 돌아갈 때: DeskBar 가 #main 을 내려놓고(html[data-desk-leaving]),
//    여기서 작업실 위에 방 색 덮개를 한 번 걷어 3D 첫 프레임이 튀어 오르지 않게 한다.
//  - 필름(/film)은 자기 검은 인트로가 있어 덮개를 씌우지 않는다.
//
// 하드 로드(첫 문서 진입)에는 재생하지 않는다 — 전환할 이전 화면이 없는데 덮개가 첫 페인트를 늦출 뿐이다.
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

let hasNavigated = false

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const playVeil = hasNavigated && pathname === '/'
  useEffect(() => {
    hasNavigated = true
  }, [])
  return (
    <>
      {children}
      {playVeil && <div key={pathname} className="route-tx" aria-hidden />}
    </>
  )
}
