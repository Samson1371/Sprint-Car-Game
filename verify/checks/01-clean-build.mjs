// AC-0.1. node 01-clean-build.mjs --sha=<commit> [--repo=<path>] [--out=<dir>]   HEAVY: needs the machine.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { HOME, args, report } from './lib.mjs'

const options = args()
if (!/^[0-9a-f]{40}$/.test(options.sha ?? '')) throw new Error('--sha must be the full 40-character commit')
const result = report('01-clean-build', options)
const repo = path.resolve(options.repo ?? path.join(import.meta.dirname, '../..'))
const clone = path.join(HOME, 'clones', `${options.sha.slice(0, 8)}-${Date.now()}`)
fs.mkdirSync(path.dirname(clone), { recursive: true })

const env = { ...process.env, CI: '1' }
delete env.VITE_BUILD_SHA
const run = (label, command, cwd = clone, extra = {}) => {
  const started = Date.now()
  const done = spawnSync(command, { cwd, shell: true, encoding: 'utf8', env: { ...env, ...extra }, maxBuffer: 1 << 28 })
  const output = `${done.stdout}\n${done.stderr}`
  fs.writeFileSync(result.file(`${label}.log`), `$ ${command}\nexit ${done.status}\n${output}`)
  return { ok: done.status === 0, exit: done.status, output, seconds: Math.round((Date.now() - started) / 1000) }
}
const git = command => run('git', `git ${command}`)

const cloned = run('clone', `git clone --no-local --no-checkout "${repo}" "${clone}"`, HOME)
if (!result.check('AC-0.1', 'git clone into a new folder outside the repository', cloned.ok, clone)) { result.save(); process.exit() }
const checkout = git(`checkout --detach ${options.sha}`)
result.check('AC-0.1', 'checkout of the commit', checkout.ok, options.sha)

const manifest = JSON.parse(fs.readFileSync(path.join(clone, 'package.json'), 'utf8'))
const listed = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.optionalDependencies }
for (const [name, version] of Object.entries({ three: '0.188.0', vite: '8.4.6', vitest: '5.1.2', typescript: '7.1.2' })) {
  result.check('AC-0.1', `package.json pins ${name} exactly`, listed[name] === version, `want ${version}, got ${listed[name]}`)
}
result.check('AC-0.1', '@types/three is listed and pinned', /^\d+\.\d+\.\d+$/.test(listed['@types/three'] ?? ''), listed['@types/three'] ?? 'missing')
for (const script of ['dev', 'build', 'preview', 'typecheck', 'test']) {
  result.check('AC-0.1', `npm script ${script}`, Boolean(manifest.scripts?.[script]), manifest.scripts?.[script] ?? 'missing')
}
for (const folder of ['src/core', 'src/shared', 'src/app', 'src/view', 'config']) {
  result.check('AC-0.1', `folder ${folder} is in the clone`, fs.existsSync(path.join(clone, folder)))
}

const install = run('npm-ci', 'npm ci')
result.check('AC-0.1', 'npm ci', install.ok, `exit ${install.exit}, ${install.seconds} s`)
// Lead's ruling: the copy that @types/three pulls into node_modules is allowed.
const filesIn = folder => fs.existsSync(folder) ? fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name)) : []
const naming = (files, pattern) => files.filter(file => pattern.test(path.basename(file)) || pattern.test(fs.readFileSync(file, 'latin1'))).map(file => path.relative(clone, file))
result.check('AC-0.1', 'Rapier is not in package.json', !/rapier/i.test(JSON.stringify(listed)))
const code = naming([...filesIn(path.join(clone, 'src')), ...filesIn(path.join(clone, 'config')), path.join(clone, 'index.html')].filter(file => fs.existsSync(file)), /@dimforge|rapier3d/i)
result.check('AC-0.1', 'Rapier is not in the game code', code.length === 0, code.join(' ') || 'none')
for (const name of ['three', 'vite', 'vitest', 'typescript']) {
  const file = path.join(clone, 'node_modules', name, 'package.json')
  const version = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).version : 'missing'
  result.check('AC-0.1', `installed ${name} matches package.json`, version === listed[name], version)
}
for (const script of ['typecheck', 'test', 'build']) {
  const done = run(script, `npm run ${script}`)
  result.check('AC-0.1', `npm run ${script}`, done.ok, `exit ${done.exit}, ${done.seconds} s`)
  // eslint-disable-next-line no-control-regex
  const plain = done.output.replace(/\x1b\[[0-9;]*m/g, '')
  if (script === 'test') result.info('AC-0.1', 'tests reported', /^\s*Tests\s+.*$/m.exec(plain)?.[0].trim() ?? 'no Tests line found')
  if (script === 'build') result.info('AC-0.1', 'build warnings', plain.split('\n').filter(line => /warn/i.test(line)).join(' / ') || 'none')
}
const status = git('status --porcelain')
result.check('AC-0.1', 'install, tests and build leave the clone clean', status.output.trim() === '', status.output.trim() || 'clean')

// The published build is made with VITE_BUILD_SHA set (.github/workflows/publish.yml), so test that one.
const publish = run('build-published', 'npm run build', clone, { VITE_BUILD_SHA: options.sha })
result.check('AC-0.1', 'npm run build the way the publish workflow does it', publish.ok, `exit ${publish.exit}`)
const dist = path.join(clone, 'dist')
const built = naming(filesIn(dist), /@dimforge|rapier/i)
result.check('AC-0.1', 'Rapier is not in the build', built.length === 0, built.join(' ') || 'none')
const files = fs.existsSync(dist) ? fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()) : []
const bytes = files.reduce((sum, entry) => sum + fs.statSync(path.join(entry.parentPath, entry.name)).size, 0)
result.info('AC-0.1', 'dist', `${files.length} files, ${(bytes / 1e6).toFixed(1)} MB`)
result.save({ clone, dist, sha: options.sha })
console.log(`\nUse in the next checks:\n  --clone="${clone}"`)
