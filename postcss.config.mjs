// PostCSS 플러그인 없음 — Next 기본(postcss-flexbugs-fixes · postcss-preset-env)을 끈다.
// 기본은 font-kerning · font-variant-numeric 에 옛 브라우저용 font-feature-settings("kern" · "tnum")를 덧붙여
// 계산 스타일을 바꾼다. Tailwind 를 쓰던 때도 이 기본은 돌지 않았다(docs/experiments/2026-12-14-tailwind-removal.md).
const config = { plugins: [] }
export default config
