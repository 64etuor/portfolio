// 코르크 보드의 종이들 — 3D 보드(workspace/board.ts)와 실제 페이지(/scenes)가 같은 그림 · 같은 자리를 쓴다.
// 다가가면 3D 물건 위로 실제 페이지가 겹쳐 켜지므로, 둘이 한 장씩 같은 자리에 같은 모습이어야 이어 보인다.
// 여기는 three 없이 캔버스만 쓴다(페이지에서도 싣는다).

export const HAND = "'Nanum Pen Script', 'Pretendard Variable', cursive"
const FONT_MONO = "'JetBrains Mono', 'Pretendard Variable', monospace"

/** 결정적 난수(같은 씨앗 → 같은 그림) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 100000) / 100000
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}


/** 종이 결 — 아주 옅은 얼룩 · 섬유 점 */
export function grain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  k = 1,
) {
  const r = rng(seed);
  for (let i = 0; i < (w * h) / 60; i++) {
    ctx.fillStyle =
      r() > 0.5
        ? `rgba(90,70,40,${0.035 * k})`
        : `rgba(255,255,255,${0.05 * k})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  // 가장자리가 살짝 누렇게(손때)
  const g = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.35,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.75,
  );
  g.addColorStop(0, "rgba(120,90,40,0)");
  g.addColorStop(1, `rgba(120,90,40,${0.12 * k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** 손글씨 한 줄 — 살짝 기울고 글자 크기가 흔들린다 */
export function hand(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  tilt = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.font = `400 ${size}px ${HAND}`;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ── 꽂을 것들의 그림 ─────────────────────────────────────────
export const PX = 32; // 1cm 당 픽셀
export const INK = "#2a2f3d";

export function drawPolaroid(
  c: HTMLCanvasElement,
  h: number,
  img: HTMLImageElement | null,
  caption: string,
  fonts: boolean,
  seed: number,
) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, seed, 0.8);
  const m = 0.55 * PX;
  const iw = W - m * 2;
  const ih = iw * 0.625;
  ctx.fillStyle = "#15171c";
  ctx.fillRect(m, m, iw, ih);
  if (img) ctx.drawImage(img, m, m, iw, ih);
  // 사진 면: 살짝 가라앉은 가장자리 · 위 왼쪽 광택
  const v = ctx.createRadialGradient(
    m + iw / 2,
    m + ih / 2,
    ih * 0.3,
    m + iw / 2,
    m + ih / 2,
    iw * 0.65,
  );
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = v;
  ctx.fillRect(m, m, iw, ih);
  const gl = ctx.createLinearGradient(m, m, m + iw * 0.6, m + ih);
  gl.addColorStop(0, "rgba(255,255,255,0.16)");
  gl.addColorStop(0.45, "rgba(255,255,255,0)");
  ctx.fillStyle = gl;
  ctx.fillRect(m, m, iw, ih);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(m, m, iw, ih);
  if (fonts) {
    // 캡션은 한 줄 — 넘치면 글자를 줄인다
    let size = 1.15 * PX
    ctx.font = `400 ${size}px ${HAND}`
    const room = iw - 12
    const tw = ctx.measureText(caption).width
    if (tw > room) size *= room / tw
    hand(ctx, caption, m + 6, m + ih + (h * PX - m - ih) * 0.62, size, INK, -0.015)
  }
}

export function drawIndexCard(c: HTMLCanvasElement, fonts: boolean) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = "#fbfaf5";
  ctx.fillRect(0, 0, W, H);
  // 위 붉은 줄 · 아래 옅은 파랑 괘선
  ctx.fillStyle = "rgba(214,72,72,0.75)";
  ctx.fillRect(0, H * 0.24, W, 2.5);
  ctx.fillStyle = "rgba(80,130,200,0.35)";
  for (let y = H * 0.24 + H * 0.17; y < H; y += H * 0.17)
    ctx.fillRect(0, y, W, 1.6);
  grain(ctx, W, H, 21, 0.7);
  if (!fonts) return;
  hand(ctx, "SCENES", W * 0.07, H * 0.2, 1.75 * PX, "#b8322c", -0.02);
  hand(ctx, "DX → AX  film", W * 0.08, H * 0.39, 1.05 * PX, INK, -0.01);
  hand(ctx, "boot · 01 — 10 · end", W * 0.08, H * 0.56, 1.0 * PX, INK, 0);
  hand(ctx, "in order! ", W * 0.5, H * 0.74, 0.95 * PX, "#3b5fb0", -0.03);
  // 밑줄 하나
  ctx.strokeStyle = "#b8322c";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(W * 0.07, H * 0.225);
  ctx.quadraticCurveTo(W * 0.3, H * 0.205, W * 0.52, H * 0.215);
  ctx.stroke();
}

export function drawSticky(
  c: HTMLCanvasElement,
  base: string,
  lines: string[],
  fonts: boolean,
  seed: number,
) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  // 위쪽 접착 띠가 조금 더 짙고, 아래로 갈수록 빛을 더 받는다
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(120,90,0,0.10)");
  g.addColorStop(0.2, "rgba(120,90,0,0)");
  g.addColorStop(1, "rgba(255,255,255,0.08)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, seed, 0.6);
  if (!fonts) return;
  lines.forEach((l, i) =>
    hand(
      ctx,
      l,
      W * 0.1,
      H * (0.34 + i * 0.25),
      1.2 * PX,
      "#22252e",
      (i % 2 ? 1 : -1) * 0.025,
    ),
  );
}

export function drawStoryboard(c: HTMLCanvasElement, fonts: boolean) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = "#f7f6f1";
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 33, 0.6);
  ctx.fillStyle = "#2b2b2b";
  ctx.font = `600 ${0.42 * PX}px ${FONT_MONO}`;
  ctx.fillText("STORYBOARD — SC.05", W * 0.08, H * 0.07);
  ctx.font = `500 ${0.3 * PX}px ${FONT_MONO}`;
  ctx.fillStyle = "#777";
  ctx.fillText("RACK FOCUS / 6 SHOTS", W * 0.08, H * 0.1);
  const r = rng(77);
  const fw = W * 0.4;
  const fh = fw * 0.6;
  for (let i = 0; i < 6; i++) {
    const x = W * 0.07 + (i % 2) * (fw + W * 0.06);
    const y = H * 0.14 + Math.floor(i / 2) * (fh + H * 0.1);
    ctx.fillStyle = "#e9e7e0";
    ctx.fillRect(x, y, fw, fh);
    // 연필 스케치 — 지평선 · 인물 · 화살표
    ctx.strokeStyle = "rgba(40,40,40,0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + fh * (0.55 + r() * 0.2));
    ctx.lineTo(x + fw - 4, y + fh * (0.5 + r() * 0.2));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      x + fw * (0.25 + r() * 0.5),
      y + fh * 0.4,
      fh * (0.08 + r() * 0.1),
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, fw, fh);
    ctx.fillStyle = "rgba(60,60,60,0.45)";
    ctx.fillRect(x, y + fh + 6, fw * (0.5 + r() * 0.4), 3);
    ctx.fillRect(x, y + fh + 13, fw * (0.3 + r() * 0.4), 3);
  }
  if (!fonts) return;
  // 빨간 펜: 한 칸에 동그라미 · 메모
  const x = W * 0.07 + fw + W * 0.06;
  const y = H * 0.14 + fh + H * 0.1;
  ctx.strokeStyle = "#c8322b";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(
    x + fw / 2,
    y + fh / 2,
    fw * 0.62,
    fh * 0.7,
    -0.08,
    0.2,
    Math.PI * 2.05,
  );
  ctx.stroke();
  hand(
    ctx,
    "hold 2s",
    x - fw * 0.15,
    y + fh + H * 0.085,
    0.85 * PX,
    "#c8322b",
    -0.05,
  );
}

export function drawTicket(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = "#d9583e";
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 51, 1);
  ctx.strokeStyle = "rgba(255,240,220,0.75)";
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  // 뜯는 선
  ctx.fillStyle = "rgba(255,240,220,0.8)";
  for (let y = 10; y < H - 8; y += 9) ctx.fillRect(W * 0.72, y, 2, 5);
  ctx.fillStyle = "#fff3e6";
  ctx.font = `700 ${0.62 * PX}px ${FONT_MONO}`;
  ctx.fillText("ADMIT ONE", W * 0.08, H * 0.52);
  ctx.font = `500 ${0.3 * PX}px ${FONT_MONO}`;
  ctx.fillText("PREMIERE · ROW F 12", W * 0.08, H * 0.75);
  ctx.save();
  ctx.translate(W * 0.86, H * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.font = `700 ${0.36 * PX}px ${FONT_MONO}`;
  ctx.fillText("No. 0042", 0, 4);
  ctx.restore();
}

/** 스프링 수첩에서 뜯은 쪽 — 위 가장자리가 들쭉날쭉(알파), 괘선 위 손글씨 할 일 */
export function drawTornPage(c: HTMLCanvasElement, fonts: boolean) {
  const ctx = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  const r = rng(88);
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 14);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, 8 + r() * 10);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = "#fdfcf7";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(90,140,200,0.35)";
  for (let y = H * 0.2; y < H; y += H * 0.105) ctx.fillRect(0, y, W, 1.6);
  ctx.fillStyle = "rgba(214,72,72,0.5)";
  ctx.fillRect(W * 0.12, 0, 1.6, H);
  grain(ctx, W, H, 89, 0.6);
  ctx.restore();
  // 뜯긴 스프링 구멍
  ctx.globalCompositeOperation = "destination-out";
  for (let x = W * 0.08; x < W; x += W * 0.1) {
    ctx.beginPath();
    ctx.arc(x, 30, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  if (!fonts) return;
  hand(ctx, "to do", W * 0.18, H * 0.18, 1.2 * PX, "#b8322c", -0.03);
  const items = ["color grade", "sound mix", "titles", "export 4K"];
  items.forEach((t, i) => {
    const y = H * (0.3 + i * 0.16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(W * 0.17, y - 0.42 * PX, 0.42 * PX, 0.42 * PX);
    if (i < 2) {
      ctx.beginPath();
      ctx.moveTo(W * 0.17 + 3, y - 0.25 * PX);
      ctx.lineTo(W * 0.17 + 0.18 * PX, y - 2);
      ctx.lineTo(W * 0.17 + 0.6 * PX, y - 0.62 * PX);
      ctx.stroke();
    }
    hand(ctx, t, W * 0.17 + 0.7 * PX, y, 1.0 * PX, INK, (r() - 0.5) * 0.04);
  });
}


// ── 자리 — 코르크 면(64 × 46cm, 가운데 원점, x 오른쪽 · y 위) 위에 놓인 것들 ─────────────
// 놓는 순서 = 겹치는 순서(나중 것이 위). 실제 페이지는 1cm = 16px(1024 × 736)로 같은 자리에 그린다.

export const BOARD_W = 64
export const BOARD_H = 46
/** 폴라로이드 한 장(와이드) */
export const POLAROID = { w: 10, h: 8.3 }

export type PinColor = 'red' | 'blue' | 'yellow' | 'green' | 'white'
export const PIN_HEX: Record<PinColor, string> = { red: '#c92e26', blue: '#2c5fd0', yellow: '#efb81f', green: '#2f9a57', white: '#f2efe8' }

export interface Curl {
  x: number
  y: number
  lift: number
  edge?: boolean
}
interface Base {
  x: number
  y: number
  rz: number
  w: number
  h: number
  curl: Curl
  seed: number
}
export type BoardItem =
  | (Base & { kind: 'polaroid'; file: string; cap: string; pin: PinColor; pinX: number })
  | (Base & { kind: 'index'; pin: PinColor })
  | (Base & { kind: 'torn'; pin: PinColor })
  | (Base & { kind: 'storyboard' })
  | (Base & { kind: 'sticky'; color: string; lines: string[] })
  | (Base & { kind: 'ticket'; pin: PinColor })

const P = POLAROID
const pol = (file: string, cap: string, x: number, y: number, rz: number, pin: PinColor, pinX: number, curl: Curl, seed: number): BoardItem => ({
  kind: 'polaroid',
  file,
  cap,
  x,
  y,
  rz,
  w: P.w,
  h: P.h,
  pin,
  pinX,
  curl,
  seed,
})
const UL = { x: -1, y: -1, lift: 0.4 }
const UR = { x: 1, y: -1, lift: 0.4 }

/** 필름 순서대로 — 위 줄: 제목 카드 · 부팅 · 01 · 02 · 03, 가운데: 04 – 08, 아래: 09 · 10 · 엔딩 · 콘티 · 할 일 */
export const BOARD_ITEMS: BoardItem[] = [
  { kind: 'index', x: -24.2, y: 15.4, rz: -0.05, w: 11.6, h: 7, pin: 'red', curl: { x: -1, y: -1, lift: 0.35 }, seed: 3 },
  pol('05-bios-boot', 'cold open · boot', -11.6, 14.2, 0.05, 'yellow', -0.3, UL, 41),
  pol('42-era-shift', '01 · the acceleration', 0.2, 15.0, -0.03, 'blue', 0.4, UR, 42),
  pol('33-ax-era', '02 · AX era', 12.0, 13.8, 0.045, 'green', -0.2, UL, 43),
  pol('28-gap-reality', '03 · the divergence', 24.0, 14.6, -0.06, 'white', 0.3, UR, 44),
  pol('29-lost-in-translation', '04 · lost in translation', -24.0, 1.6, 0.06, 'blue', 0.2, UL, 45),
  pol('41-perspectives', '05 · perspectives', -12.0, 0.6, -0.04, 'red', -0.4, UR, 46),
  pol('30-collision', '06 · collision', 0.2, 1.8, 0.03, 'yellow', 0.1, UL, 47),
  pol('31-cost-cascade', '07 · cost cascade', 12.0, 0.4, -0.055, 'green', 0.5, UR, 48),
  pol('32-the-connector', '08 · the connector', 23.8, 1.2, 0.05, 'red', -0.2, UL, 49),
  pol('36-bridge-experts', '09 · the bridge', -23.6, -11.8, -0.04, 'white', 0.3, UR, 50),
  pol('37-cross-domain', '10 · cross-domain', -11.6, -12.8, 0.05, 'blue', -0.1, UL, 51),
  pol('38-ending-catchphrase', 'ending ★', 0.4, -12.0, -0.035, 'red', 0.2, { x: -1, y: -1, lift: 0.5 }, 52),
  { kind: 'storyboard', x: 12.2, y: -13.0, rz: -0.02, w: 9.4, h: 12, curl: { x: 1, y: -1, lift: 1.1 }, seed: 5 },
  { kind: 'torn', x: 24.0, y: -12.4, rz: 0.05, w: 8, h: 9.4, pin: 'blue', curl: { x: 1, y: -1, lift: 0.6 }, seed: 4 },
  { kind: 'sticky', x: 17.0, y: 9.4, rz: 0.08, w: 5.8, h: 5.8, color: '#f6dc5c', lines: ['fix timing', '@ 02:14 !'], curl: { x: 0, y: -1, lift: 0.55, edge: true }, seed: 8 },
  { kind: 'sticky', x: -17.4, y: -19.4, rz: -0.09, w: 5.4, h: 5.4, color: '#9fd8c4', lines: ['ending', '→ v2 ?'], curl: { x: 0, y: -1, lift: 0.45, edge: true }, seed: 10 },
  { kind: 'ticket', x: 6.4, y: -20.0, rz: 0.12, w: 8.4, h: 3.7, pin: 'red', curl: { x: 1, y: 1, lift: 0.3 }, seed: 12 },
]

/** 핀 자리(종이 자기 좌표, cm) */
export function pinOf(it: BoardItem): [number, number] | null {
  if (it.kind === 'polaroid') return [it.pinX, it.h / 2 - 0.85]
  if (it.kind === 'index') return [it.w / 2 - 1.6, it.h / 2 - 0.9]
  if (it.kind === 'torn') return [0.4, it.h / 2 - 1.6]
  if (it.kind === 'ticket') return [it.w * 0.29, it.h * 0.24]
  return null
}
/** 압정 자리(콘티 위 두 귀퉁이) */
export function tacksOf(it: BoardItem): [number, number][] {
  return it.kind === 'storyboard' ? [[-it.w / 2 + 0.8, it.h / 2 - 0.8], [it.w / 2 - 0.8, it.h / 2 - 0.8]] : []
}
/** 종이 위 한 점(종이 좌표 → 판 좌표) */
export function onItem(it: BoardItem, lx: number, ly: number): [number, number] {
  return [it.x + lx * Math.cos(it.rz) - ly * Math.sin(it.rz), it.y + lx * Math.sin(it.rz) + ly * Math.cos(it.rz)]
}
/** 붉은 실이 지나는 핀 — 제목 카드 → 부팅 → 01 → 02 → 03(위 줄을 따라) */
export const BOARD_STRING = [0, 1, 2, 3, 4]

/** 종이 한 장을 캔버스에 그린다(폴라로이드는 사진이 따로 온다) */
export function drawItem(c: HTMLCanvasElement, it: BoardItem, fonts: boolean, img: HTMLImageElement | null = null) {
  if (it.kind === 'polaroid') drawPolaroid(c, it.h, img, it.cap, fonts, it.seed)
  else if (it.kind === 'index') drawIndexCard(c, fonts)
  else if (it.kind === 'torn') drawTornPage(c, fonts)
  else if (it.kind === 'storyboard') drawStoryboard(c, fonts)
  else if (it.kind === 'sticky') drawSticky(c, it.color, it.lines, fonts, it.seed)
  else drawTicket(c)
}
