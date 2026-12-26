import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, it } from 'node:test'
import { notices, shipped } from './notices.mts'

const root = mkdtempSync(join(tmpdir(), 'notices-'))
after(() => rmSync(root, { recursive: true, force: true }))

/** A package in the test's own folder, and the id its code would be bundled under. */
function install(name: string, license: string | undefined, files: Record<string, string>) {
  const folder = join(root, 'node_modules', name)
  mkdirSync(folder, { recursive: true })
  const manifest = JSON.stringify({ name, version: '1.0.0', license })
  for (const [file, text] of Object.entries({ 'package.json': manifest, ...files }))
    writeFileSync(join(folder, file), text)
  return `node_modules/${name}/index.js`
}

describe('notices', () => {
  it('names every package the build takes code from today, and the two that Phase 2 adds', () => {
    // As Vite 7.3.8 names them: probed with Papa Parse and Valibot imported.
    const here = process.cwd().replaceAll('\\', '/')
    const text = notices(
      [
        `${here}/node_modules/preact/dist/preact.mjs`,
        `${here}/node_modules/preact/hooks/dist/hooks.mjs`,
        'node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2',
        `\0${here}/node_modules/papaparse/papaparse.min.js?commonjs-module`,
        `${here}/node_modules/valibot/dist/index.mjs`,
        '\0commonjsHelpers.js',
        `${here}/package.json`,
        'package.json',
      ],
      here,
      'Intro',
    )
    const names = ['@fontsource-variable/public-sans', 'papaparse', 'preact', 'valibot', 'vite']
    const headings = names.map((name) => {
      const { version, license } = JSON.parse(
        readFileSync(`node_modules/${name}/package.json`, 'utf8'),
      )
      return `${name} ${version} (${license})`
    })
    assert.deepEqual(
      text.split('\n').filter((line) => /^\S+ \d+\.\d+\.\d+ \(/.test(line)),
      headings,
    )
    // A byte order mark, so a browser can't read the file as anything but UTF-8.
    assert.ok(text.startsWith('\uFEFFIntro\n'))
    assert.match(text, /Copyright \(c\) 2015-present Jason Miller/)
  })

  it('reads the build’s ids from the code left in, from fonts and from stylesheets', () => {
    const module = (renderedLength: number) => ({ renderedLength })
    const bundle = {
      chunk: {
        type: 'chunk',
        modules: { 'kept.js': module(9), 'left-out.js': module(0), 'taken-out.css': module(0) },
      },
      font: { type: 'asset', fileName: 'a.woff2', originalFileNames: ['font.woff2'] },
      // A stylesheet shared between chunks names no file.
      style: { type: 'asset', fileName: 'a.css', originalFileNames: [] },
    }
    const watched = ['/x/node_modules/a/imported.css', '/x/src/own.css', '/x/node_modules/a/b.js']
    assert.deepEqual(shipped(bundle as never, watched), [
      'kept.js',
      'taken-out.css',
      'font.woff2',
      '/x/node_modules/a/imported.css',
    ])
  })

  it('stops at a script it can’t see into, such as a web worker', () => {
    const worker = { type: 'asset', fileName: 'assets/worker.js', originalFileNames: [] }
    assert.throws(
      () => shipped({ worker } as never, []),
      /can't tell what assets\/worker\.js holds/,
    )
  })

  it('takes the inner package of two, and every license file it has', () => {
    install('outer', 'MIT', { LICENSE: 'outer’s text' })
    install('outer/node_modules/inner', 'Apache-2.0', {
      'license.md': 'inner’s text',
      NOTICE: 'inner’s notice',
    })
    const text = notices(['node_modules/outer/node_modules/inner/index.js'], root, 'Intro')
    assert.match(text, /inner’s text/)
    assert.match(text, /inner’s notice/)
    assert.doesNotMatch(text, /outer’s text/)
  })

  it('stops at a shipped package with no license text', () => {
    const bare = install('bare', 'MIT', { NOTICE: 'a notice is not a license' })
    assert.throws(() => notices([bare], root, ''), /bare 1\.0\.0 ships with no license text/)
  })

  it('stops at a license the project doesn’t allow', () => {
    const cases = { copyleft: 'GPL-3.0', unnamed: undefined, code: 'OFL-1.1' }
    for (const [name, license] of Object.entries(cases)) {
      const id = install(name, license, { LICENSE: 'text' })
      assert.throws(() => notices([id], root, ''), /doesn't allow/, name)
    }
    const font = install('@fontsource/some', 'OFL-1.1', { LICENSE: 'text' })
    assert.match(notices([font], root, ''), /some 1\.0\.0 \(OFL-1\.1\)/)
  })

  it('stops at anything it can’t place, so nothing ships unnamed', () => {
    for (const id of ['virtual:extra', '\0some-plugin', 'no/such/file.js'])
      assert.throws(() => notices([id], root, ''), /can't tell which package/, id)
  })
})
