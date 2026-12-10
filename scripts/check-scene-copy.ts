// 장면 글자 표준 검사 — 한글 문자열(리터럴 · 템플릿 · JSX 글자)은 각 장면의 copy.ts 에만 있어야 한다(주석은 상관없다).
//   npm run check:copy            → 위반이 있으면 목록을 찍고 exit 1
//   npm run check:copy -- --count → 장면별 위반 개수만
// 장면 폴더 밖(catalog.ts 같은 공용 목록)은 l('한', 'en') 쌍 안이면 된다.
// 예외: gantt-cpm 은 커리어 정본(data.ts · data-en.ts)이 자기 ko/en 구조를 갖는다.

import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const ROOT = path.join(process.cwd(), 'src/scenes')
const EXEMPT = [/\/copy\.ts$/, /\/gantt-cpm\//, /\/_host\/fonts\.ts$/ /* 글꼴 미리 받기용 글자 견본 — 화면 글자가 아니다 */]
const HANGUL = /[ㄱ-ㆎ가-힣]/
const countOnly = process.argv.includes('--count')

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return files(p)
    return /\.tsx?$/.test(e.name) ? [p] : []
  })
}

const hits: { file: string; line: number; text: string }[] = []
for (const file of files(ROOT)) {
  if (EXEMPT.some((re) => re.test(file))) continue
  // src/scenes/<장면>/ 이 아닌 파일(목록 · 공용) — 쌍이면 허용
  const shared = path.dirname(file) === ROOT
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const visit = (node: ts.Node) => {
    let text: string | null = null
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) text = node.text
    else if (ts.isJsxText(node)) text = node.text
    const inPair = (n: ts.Node) => ts.isCallExpression(n.parent) && ts.isIdentifier(n.parent.expression) && n.parent.expression.text === 'l'
    if (text && HANGUL.test(text) && !(shared && inPair(node))) {
      const { line } = src.getLineAndCharacterOfPosition(node.getStart())
      hits.push({ file: path.relative(process.cwd(), file), line: line + 1, text: text.trim().slice(0, 60) })
    }
    ts.forEachChild(node, visit)
  }
  visit(src)
}

if (countOnly) {
  const by = new Map<string, number>()
  for (const h of hits) {
    const scene = h.file.split('/')[2]
    by.set(scene, (by.get(scene) ?? 0) + 1)
  }
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1])) console.log(`${String(v).padStart(5)}  ${k}`)
} else {
  for (const h of hits) console.log(`${h.file}:${h.line}  ${h.text}`)
}
console.log(hits.length ? `\n✗ 한글 문자열 ${hits.length}개가 copy.ts 밖에 있다` : '✓ 장면 글자가 모두 copy.ts 에 있다')
process.exit(hits.length ? 1 : 0)
