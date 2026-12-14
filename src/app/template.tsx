'use client'

// 라우트 전환 — 작업실 셸이 맡는다.
//  - 페이지(물건)로 들어갈 때: DeskShell 이 #main 을 손에 들려 올라오듯 띄운다.
//  - 페이지에서 작업실로 돌아갈 때: DeskBar 가 그 페이지를 그대로 얹어 두고(page-handoff freezePage), 작업실이 다 서면 걷는다.
//    얹은 게 없는 첫 방문(커피 오프닝, lib/desk/entry.ts welcome)에만 여기서 방 색 덮개를 한 번 걷어 3D 첫 프레임이 튀어 오르지 않게 한다.
//    다시 들어오는 길(revisit)은 작업실이 제 덮개를 방이 설 때까지 씌우고 걷는다.
//  - 필름(/film)은 자기 검은 인트로가 있어 덮개를 씌우지 않고, 필름 끝에서 작업실로 올 때도 작업실의 검은 덮개가 맡는다.
//
// 하드 로드(첫 문서 진입)에는 재생하지 않는다 — 전환할 이전 화면이 없는데 덮개가 첫 페인트를 늦출 뿐이다.
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { deskEntry } from '@/lib/desk/entry'

let hasNavigated = false

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // 돌아온 페이지를 그대로 얹어 두었으면(page-handoff freezePage) 그게 덮개다. 필름 끝 · 다시 들어옴은 작업실이 제 덮개를 쓴다
  const playVeil = hasNavigated && pathname === '/' && deskEntry() === 'welcome'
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
