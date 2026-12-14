// scripts/capture-coffee-opening.ts 가 쓴다 — 손으로 고치지 않는다(npm run gen:coffee-opening).
// 첫 화면(커피 오프닝)의 층 자리 — 칸 화면에 대한 %. liquid.empty = 빈 높이의 transform(translate % · scale), ox/oy = transform-origin(%)
export const OPENING_GEOMETRY = {
  wide: {
    liquid: {
      x: 55.8125,
      y: 40.3,
      w: 21.9375,
      h: 19.3,
      ox: 49.9999,
      oy: 49.9296,
      empty: {
        tx: -3.2318,
        ty: 57.8365,
        sx: 0.95741,
        sy: 1.05189,
      },
    },
    lip: {
      x: 55.3125,
      y: 39.9,
      w: 22.6875,
      h: 31.8,
    },
    steam: {
      x: 52.4375,
      y: 0,
      w: 32.4375,
      h: 48,
    },
  },
  hd: {
    liquid: {
      x: 58.5938,
      y: 38.9815,
      w: 19.5833,
      h: 18.7963,
      ox: 49.9851,
      oy: 50.1843,
      empty: {
        tx: -3.9261,
        ty: 58.9705,
        sx: 0.95752,
        sy: 1.05307,
      },
    },
    lip: {
      x: 58.0208,
      y: 38.6111,
      w: 20.3646,
      h: 31.2037,
    },
    steam: {
      x: 56.3542,
      y: 0,
      w: 28.5938,
      h: 46.5741,
    },
  },
  tall: {
    liquid: {
      x: 17.6862,
      y: 50.4598,
      w: 50.6649,
      h: 13.4273,
      ox: 49.982,
      oy: 49.6575,
      empty: {
        tx: 0.3854,
        ty: 55.883,
        sx: 0.97222,
        sy: 1.03501,
      },
    },
    lip: {
      x: 17.1543,
      y: 50.2146,
      w: 51.7287,
      h: 21.7045,
    },
    steam: {
      x: 0,
      y: 0,
      w: 80.5851,
      h: 55.9166,
    },
  },
} as const

/** 김 영상 — 시작 시각(엔진 김의 uT) · 한 바퀴 · 이음 섞기(초) */
export const OPENING_STEAM = { t0: 20, loop: 4, blend: 1 } as const
