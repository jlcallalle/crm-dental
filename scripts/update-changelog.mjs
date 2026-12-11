import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = fileURLToPath(new URL('../CHANGELOG.md', import.meta.url))
const root = fileURLToPath(new URL('../', import.meta.url))
const start = '<!-- changelog:commits:start -->'
const end = '<!-- changelog:commits:end -->'
const source = readFileSync(file, 'utf8')
const from = source.indexOf(start), to = source.indexOf(end)
if (from < 0 || to < from || source.indexOf(start, from + start.length) !== -1 || source.indexOf(end, to + end.length) !== -1) {
  throw new Error('CHANGELOG.md debe contener un único bloque changelog:commits válido.')
}
const log = execFileSync('git', ['log', '--date=short', '--format=%h%x09%ad%x09%s'], { cwd: root, encoding: 'utf8', windowsHide: true })
const dates = new Map()
const escape = value => value.replace(/[\\`*_[\]<>]/g, '\\$&')
let count = 0
for (const line of log.trim().split('\n').filter(Boolean)) {
  const [hash, date, ...subject] = line.split('\t')
  if (!/^[a-f0-9]+$/.test(hash) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Git devolvió un registro no válido.')
  if (!dates.has(date)) dates.set(date, [])
  dates.get(date).push(`- \`${hash}\` — ${escape(subject.join('\t'))}`)
  count++
}
const generated = [...dates].map(([date, entries]) => `### ${date}\n\n${entries.join('\n')}`).join('\n\n')
const result = `${source.slice(0, from + start.length)}\n\n${generated}\n\n${source.slice(to)}`
if (result !== source) writeFileSync(file, result, 'utf8')
console.log(`CHANGELOG.md actualizado: ${count} commits. Notas funcionales conservadas.`)
