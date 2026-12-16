import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FlatCompat } from '@eslint/eslintrc'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      '.next-*/**',
      '.vercel/**',
      'node_modules/**',
      'public/**',
      'next-env.d.ts',
      '_to-delete/**',
      '_vite_archive/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    files: ['src/components/workspace/catalog/**/*.{ts,tsx}'],
    ignores: ['src/components/workspace/catalog/surface.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'NewExpression[callee.property.name="WebGLRenderer"], NewExpression[callee.name="WebGLRenderer"]',
          message: '카탈로그 제품은 surface.tsx의 WebGL 렌더러를 공유하세요.',
        },
        {
          selector: 'CallExpression[callee.property.name="getContext"][arguments.0.value=/^(experimental-)?webgl/]',
          message: '추가 WebGL 컨텍스트 대신 카탈로그 surface를 사용하세요.',
        },
      ],
    },
  },
]

export default eslintConfig
