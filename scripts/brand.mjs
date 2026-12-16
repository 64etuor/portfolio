// node scripts/brand.mjs — dp 로고와 견본만 생성한다. 사이트 아이콘은 별도로 관리한다.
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
const icons = new Map()
for (const size of [16, 32, 48, 96]) {
  icons.set(size, await png(tab, size))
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
