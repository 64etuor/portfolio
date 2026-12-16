// 작업실 화면 배치(px) — 유리 키 판 · 페이지 종이 · 카메라 여백. 엔진(createWorkspace 옵션)이 창 크기가 바뀔 때마다 부른다

/** 유리 키 판 자리(px) — 넓은 화면은 왼쪽 글자 칸 아래, 폰은 아래 띠. 보조 키(테마·언어)는 오른쪽 위 */
/** 데스크톱의 아래 여유 — 맥 독(자동 숨김 포함)이 창 아래 70px 남짓을 덮는다. 웹에선 독을 알 수 없으니 넓은 화면이면 늘 비워 둔다. */
export function dockGap(w: number, h: number) {
  return w >= 760 && h >= 640 ? 78 : 26
}

export function deckRects() {
  const w = window.innerWidth
  const h = window.innerHeight
  if (w < 760)
    return {
      narrow: true,
      nav: { x: 12, y: h - 132, w: w - 24, h: 116 },
      util: { x: w - 162, y: 12, w: 150, h: 44 },
    }
  // 판 위쪽에 이름이 새겨져 있으므로 판이 화면 왼쪽 칸 위에서 아래까지 선다
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  const top = clamp(h * 0.035, 18, 36)
  const left = Math.round(Math.min(Math.max(w * 0.3, 380), 560))
  return {
    narrow: false,
    nav: { x: 30, y: top, w: left - 60, h: Math.max(300, h - top - dockGap(w, h) - 70) },
    util: { x: w - 40 - 110, y: 22, w: 110, h: 76 },
  }
}

// desk.css 의 종이(.desk-object) 자리와 같은 셈 — 폭 min(화면 − 2·여백, 1000), 위 막대 아래 여백
export function pageRect() {
  const vw = window.innerWidth
  if (vw < 760) return { x: 10, y: 64, w: vw - 20 }
  const gutter = Math.min(40, Math.max(10, vw * 0.03))
  const w = Math.min(vw - 2 * gutter, 1000)
  return { x: (vw - w) / 2, y: 76 + Math.min(18, Math.max(4, vw * 0.014)), w }
}

/** 카메라가 물건을 화면에 맞출 때 비워 둘 여백 — 위 막대 · 키 판 · 독 */
export function insets() {
  const w = window.innerWidth
  const h = window.innerHeight
  if (w < 760)
    return {
      top: 64,
      bottom: 18,
      left: 10,
      right: 10,
      overviewLeft: 0,
      overviewTop: Math.round(h * 0.25),
      overviewBottom: 150,
    }
  return {
    top: 84,
    bottom: dockGap(w, h) + 40,
    left: 40,
    right: 40,
    overviewLeft: Math.round(Math.min(Math.max(w * 0.3, 360), 560)),
    overviewTop: 64,
    overviewBottom: dockGap(w, h) + 4,
  }
}

// 종이 폭 21, 집게 폭 10. 돌출된 집게의 원근과 모서리 여백을 감안해 왼쪽 23.5% 안에 둔다.
export function clipBackLayout({ left, right, top }: { left: number; right: number; top: number }) {
  const paper = right - left
  // 왼쪽은 종이와 항상 일치시킨다. 집게와 작업실 버튼은 높이와 폭으로 피한다.
  const available = paper * 0.235
  const arrow = available >= 61
  const width = !arrow ? 42 : available < 77 ? 56 : 72
  const height = !arrow ? 26 : available < 77 ? 30 : 34
  const above = available < width + 2
  const y = above ? top - paper * 0.19 - height - 6 : top - paper * 0.08 - height / 2
  const stacked = y < 65 && left < 100
  return { stacked, arrow, style: { left, top: Math.max(stacked ? 42 : 5, y), width, height } }
}
