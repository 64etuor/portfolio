// node scripts/brand.mjs — 로고 원본에서 탭, 홈 화면, 인쇄용 파일을 만든다.
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const mark = await readFile('public/brand/logo-mark.svg', 'utf8')
const ink = '#242421'
const paper = '#f8f6f0'
const svg = (color, inset = 0, radius = 0) =>
  mark.replace(ink, color).replace('<g ', `<rect width="96" height="96" rx="${radius}" fill="${ink}"/><g transform="translate(${inset} ${inset}) scale(${1 - inset / 48})" `)
const png = (source, size) => sharp(Buffer.from(source), { density: 768 }).resize(size, size).png().toBuffer()
const save = (name, data) => writeFile(`public/${name}`, data)
const tab = svg(paper, 5, 20)
await save('favicon.svg', tab)
const icons = new Map()
for (const size of [16, 32, 48, 96]) {
  const data = await png(tab, size)
  await save(`favicon-${size}x${size}.png`, data)
  icons.set(size, data)
}

// ICO 각 항목은 같은 크기의 PNG를 가리킨다.
const header = Buffer.alloc(6 + 16 * icons.size)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(icons.size, 4)
let offset = header.length
let entry = 6
for (const [size, data] of icons) {
  header[entry] = header[entry + 1] = size
  header.writeUInt16LE(1, entry + 4)
  header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(data.length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += data.length
  entry += 16
}
await save('favicon.ico', Buffer.concat([header, ...icons.values()]))

for (const size of [180, 192, 512]) {
  const file = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
  const data = await png(svg(paper, 14), size)
  await save(file, data)
  await save('brand/' + file, data)
}
for (const [suffix, color] of [
  ['', ink],
  ['-dark', ink],
  ['-light', paper],
  ['-gold', '#aa906b'],
]) {
  await save(`brand/logo-mark${suffix}.png`, await png(mark.replace(ink, color), 512))
}
for (const size of [16, 32, 48, 64, 128, 256, 512, 1024]) {
  await save(`brand/logo-mark-square-${size}.png`, await png(mark, size))
  if ([128, 256, 512].includes(size)) {
    await save(`brand/logo-mark-square-dark-${size}.png`, await png(mark.replace(ink, paper), size))
  }
}
const sheet = sharp({ create: { width: 780, height: 360, channels: 3, background: paper } })
await sheet
  .composite([
    { input: await png(mark, 214), left: 88, top: 73 },
    {
      input: await sharp({ create: { width: 390, height: 360, channels: 3, background: '#dddcd6' } })
        .png()
        .toBuffer(),
      left: 390,
      top: 0,
    },
    ...[16, 32, 48, 96].map((size, i) => ({ input: icons.get(size), left: [444, 494, 560, 640][i], top: 180 - size / 2 })),
  ])
  .png()
  .toFile('public/brand/logo-asset-sheet.png')
