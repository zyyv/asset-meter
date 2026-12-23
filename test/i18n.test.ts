import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { setLanguage, t } from '../src/i18n'
import { hoverMetadataHtml } from '../src/metadata/rendering/hover'

afterEach(() => setLanguage('en'))

it('switches languages without reusing cached hover text from the previous language', () => {
  const rows = [
    {
      key: 'Camera',
      label: 'Camera',
      value: 'Demo',
      section: 'equipment' as const,
    },
  ]
  setLanguage('auto', 'zh-cn')
  expect(hoverMetadataHtml(rows)).toContain('相机')
  setLanguage('en', 'zh-cn')
  expect(hoverMetadataHtml(rows)).toContain('Camera')
  setLanguage('zh-CN', 'en')
  expect(t('Saved {0} · {1}', 'a{1}.png', '42%')).toBe('已保存 a{1}.png · 42%')
  expect(t('Unknown EXIF field')).toBe('Unknown EXIF field')
})

it('ships both native translations for every manifest placeholder', () => {
  const read = (file: string) => readFileSync(join(__dirname, '..', file), 'utf8')
  const keys = [
    ...read('package.json').matchAll(/"%([\w.]+)%"/g),
  ].map(match => match[1]).sort()
  for (const file of ['package.nls.json', 'package.nls.zh-cn.json']) {
    expect(Object.keys(JSON.parse(read(file))).sort()).toEqual(keys)
  }
})
