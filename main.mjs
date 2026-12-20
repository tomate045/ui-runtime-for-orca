import { readManifest, registeredKey, publishAssets, findOrcaDir } from './ui-module-publisher.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSETS_SRC = path.join(__dirname, 'assets')
const MANIFEST = readManifest(__dirname)
const PLUGIN_KEY = registeredKey(__dirname, MANIFEST)
const VERSION = String(MANIFEST.version || '0.0.0')

export function publishModule(orcaDir) {
  return publishAssets(orcaDir, ASSETS_SRC, {
    ...JSON.parse(fs.readFileSync(path.join(ASSETS_SRC, 'ui-module.json'), 'utf8')),
    pluginKey: PLUGIN_KEY,
    version: VERSION,
  })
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
  const runPublish = async () => {
    let meta, error
    try {
      const orcaDir = findOrcaDir()
      if (!orcaDir) throw new Error('インストール先が見つかりません')
      meta = publishModule(orcaDir)
    } catch (err) {
      error = String(err)
      orca.log?.('UI Runtime: ' + error)
    }
    return meta ? `UI Runtime: 再配置しました (${meta.rev})` : 'UI Runtime: ' + error
  }
  if (orca?.commands?.register) {
    trackDisposable(orca.commands.register('republish', runPublish))
  }
}
