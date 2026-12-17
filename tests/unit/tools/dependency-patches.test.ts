import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Linter } from 'eslint'
import importX from 'eslint-plugin-import-x'
import ts from 'typescript'
import { createVueLanguagePlugin, forEachEmbeddedCode, getDefaultCompilerOptions } from '@vue/language-core'
import { expect, test } from 'vitest'

const require = createRequire(import.meta.url)

test('node-pre-gyp can package and reinstall a local binding with tar 8', ({ onTestFinished }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'codex-events-binding-'))
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }))
  const cli = require.resolve('@mapbox/node-pre-gyp/bin/node-pre-gyp')
  const binding = join(cwd, 'lib', 'fixture.node')
  mkdirSync(join(cwd, 'lib'))
  writeFileSync(binding, 'fixture bytes')
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({
    name: 'fixture',
    version: '1.0.0',
    main: 'index.js',
    binary: { module_name: 'fixture', module_path: 'lib', host: pathToFileURL(join(cwd, 'build/stage')).href }
  }))

  execFileSync(process.execPath, [cli, 'package'], { cwd, stdio: 'pipe' })
  rmSync(binding)
  execFileSync(process.execPath, [cli, 'install'], { cwd, stdio: 'pipe' })
  expect(readFileSync(binding, 'utf8')).toBe('fixture bytes')
})

test.each([
  ['ESM', importX],
  ['CommonJS', require('eslint-plugin-import-x') as typeof importX]
])('enforces import boundaries with the %s plugin and minimatch 11', (_, plugin) => {
  const linter = new Linter()
  const config = {
    plugins: { imports: plugin },
    rules: { 'imports/no-internal-modules': ['error', { forbid: ['zod/**/*'] }] }
  } as const

  expect(linter.verify('import { z } from "zod"', config)).toEqual([])
  expect(linter.verify('import { z } from "zod/v4"', config)).toMatchObject([
    { ruleId: 'imports/no-internal-modules', messageId: 'noAllowed' }
  ])
})

test('preserves URL strings inside Vue loop scopes during type generation', () => {
  const plugin = createVueLanguagePlugin<string>(ts, {}, getDefaultCompilerOptions(), id => id)
  const source = '<script setup lang="ts">\nconst items = [{ url: "" }]\n</script>'
    + '<template><div v-for="item in items" :key="item.url">'
    + '<AppInput v-model="item.url" placeholder="https://example.com" />'
    + '</div></template>'
  const code = plugin.createVirtualCode!('/test.vue', 'vue', ts.ScriptSnapshot.fromString(source))!
  const script = [...forEachEmbeddedCode(code)].find(code => code.id === 'script_ts')!
  const generated = script.snapshot.getText(0, script.snapshot.getLength())
  const parsed = ts.createSourceFile('test.ts', generated, ts.ScriptTarget.Latest)

  expect((parsed as ts.SourceFile & { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics).toEqual([])
  expect(generated).not.toContain('https:/*')
})
