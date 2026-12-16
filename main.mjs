import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSETS_SRC = path.join(__dirname, 'assets')
// Orca installs workers under plugins/<registered key>/<content hash>/.
// Git installs can use the repository owner instead of the manifest publisher.
function readManifest(root) {
  return JSON.parse(fs.readFileSync(path.join(root, 'orca-plugin.json'), 'utf8'))
}
function registeredKey(root, manifest = readManifest(root)) {
  const { id, publisher } = manifest
  const parent = path.dirname(root)
  const key = path.basename(parent)
  if (path.basename(path.dirname(parent)) === 'plugins' &&
      /^[a-f0-9]{64}$/i.test(path.basename(root)) &&
      key.endsWith('.' + id) && key.length > id.length + 1) return key
  return publisher + '.' + id
}
const MANIFEST = readManifest(__dirname)
const PLUGIN_KEY = registeredKey(__dirname, MANIFEST)
const MODULE_ID = 'ui-runtime'
const VERSION = String(MANIFEST.version || '0.0.0')

function findOrcaDir() {
  const candidates = [
    process.env.ORCA_APP_DIR,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'orca'),
  ].filter(Boolean)
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'resources'))) return dir
  }
  return null
}

function writeAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = filePath + '.tmp-' + process.pid + '-' + crypto.randomBytes(4).toString('hex')
  try {
    fs.writeFileSync(tmp, data)
    fs.renameSync(tmp, filePath)
  } catch (err) {
    try { fs.unlinkSync(tmp) } catch {}
    throw err
  }
}

export function publishModule(orcaDir) {
  const dst = path.join(orcaDir, 'ui-module-loader', 'modules', PLUGIN_KEY)
  const existingMeta = readExistingModuleMeta(dst)
  if (existingMeta && isStrictlyNewer(existingMeta.version, VERSION)) return existingMeta
  fs.mkdirSync(dst, { recursive: true })
  const hash = crypto.createHash('sha256')
  const files = ['runtime.js', 'runtime.css']
  for (const f of files) {
    const buf = fs.readFileSync(path.join(ASSETS_SRC, f))
    hash.update(f).update(buf)
    writeAtomic(path.join(dst, f), buf)
  }
  const meta = {
    id: MODULE_ID,
    pluginKey: PLUGIN_KEY,
    version: VERSION,
    loaderApi: 1,
    layer: 'runtime',
    priority: 0,
    requires: {},
    scripts: ['runtime.js'],
    styles: ['runtime.css'],
    rev: hash.digest('hex').slice(0, 16),
  }
  writeAtomic(path.join(dst, 'module.json'), Buffer.from(JSON.stringify(meta, null, 2) + '\n', 'utf8'))
  return meta
}

let activeDisposables = []

function trackDisposable(d) {
  if (!d) return
  if (typeof d === 'function') activeDisposables.push(() => d())
  else if (typeof d.dispose === 'function') activeDisposables.push(() => d.dispose())
}

export function deactivate() {
  for (const fn of activeDisposables.splice(0)) {
    try { fn() } catch {}
  }
}

export default async function activate(orca) {
  deactivate()
  trackDisposable(orca?.events?.on?.('workspace.changed', () => {}))
  const runPublish = () => {
    const orcaDir = findOrcaDir()
    return orcaDir ? publishModule(orcaDir) : null
  }
  if (orca?.commands?.register) {
    trackDisposable(orca.commands.register('republish', () => {
      const meta = runPublish()
      return meta ? `UI Runtime: 再配置しました (${meta.rev})` : 'UI Runtime: インストール先が見つかりません'
    }))
  }
  runPublish()
}


function isStrictlyNewer(existingVer, ourVer) {
  const parse = (v) => {
    const m = String(v || '').trim().match(/^(\d+)\.(\d+)\.(\d+)/)
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
  }
  const a = parse(existingVer)
  const b = parse(ourVer)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return false
}
function readExistingModuleMeta(dst) {
  try { return JSON.parse(fs.readFileSync(path.join(dst, 'module.json'), 'utf8')) } catch { return null }
}
