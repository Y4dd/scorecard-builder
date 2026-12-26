// The license rule (CLAUDE.md, Hard rules) and the notices file the built site ships
// (vite.config.ts). scripts/licenses.test.mts holds the lockfile to the same list.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Rollup } from 'vite'

const ALLOWED = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MIT OR Apache-2.0']

/** Fonts may also use the SIL Open Font License. */
export const allowed = (name: string, license: string) =>
  ALLOWED.includes(license) || (license === 'OFL-1.1' && name.startsWith('@fontsource'))

/**
 * The folder of the package a bundled id comes from, or null for one of the project's own files.
 * Anything else stops the build.
 */
function folderOf(id: string, root: string) {
  const path = id.replace(/^\0/, '').split('?')[0].replaceAll('\\', '/')
  const installed = path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)
  if (installed) return resolve(root, installed[1])
  if (id.startsWith('\0')) {
    // Helpers that the build tool writes into the code.
    if (path === 'commonjsHelpers.js' || path.startsWith('vite/'))
      return resolve(root, 'node_modules/vite')
  } else {
    const file = resolve(root, path)
    if (existsSync(file) && !relative(root, file).startsWith('..')) return null
  }
  throw new Error(`Licenses: can't tell which package ${JSON.stringify(id)} comes from`)
}

function notice(folder: string) {
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
  const { name, version, license = 'no license field' } = manifest
  if (!allowed(name, license))
    throw new Error(
      `Licenses: ${name} ${version} ships under "${license}", which CLAUDE.md doesn't allow`,
    )
  const files = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(licen[cs]e|copying|notice)/i.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  if (files.every((file) => /^notice/i.test(file)))
    throw new Error(`Licenses: ${name} ${version} ships with no license text`)
  const texts = files.map((file) => readFileSync(join(folder, file), 'utf8').trim())
  return [`${name} ${version} (${license})`, ...texts].join('\n\n')
}

/** The ids of everything a build ships, from its output and from the files it watched. */
export function shipped(bundle: Rollup.OutputBundle, watched: string[]) {
  const ids = Object.values(bundle).flatMap((file) => {
    if (file.type === 'chunk')
      return (
        Object.entries(file.modules)
          // Code that was all left out ships nothing. CSS is taken out of its module.
          .filter(([id, module]) => module.renderedLength > 0 || /\.css($|\?)/.test(id))
          .map(([id]) => id)
      )
    // A web worker comes out as such a file, with packages inside that nothing here can name.
    if (file.fileName.endsWith('.js') && !file.originalFileNames.length)
      throw new Error(`Licenses: can't tell what ${file.fileName} holds`)
    return file.originalFileNames
  })
  // A package's stylesheet that another one imports shows up only here.
  return [...ids, ...watched.filter((id) => /node_modules\/.*\.css$/.test(id))]
}

/** The notices file for a build that bundled these ids: each package once, in name order. */
export function notices(ids: string[], root: string, intro: string) {
  const folders = new Set(ids.map((id) => folderOf(id, root)).filter((folder) => folder !== null))
  const parts = [intro, ...new Set([...folders].map(notice).sort())]
  // The byte order mark tells a browser the file is UTF-8, whatever the server says.
  return `\uFEFF${parts.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`
}
