import { readManifest, registeredKey, publishAssets, findOrcaDir } from './ui-module-publisher.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSETS_SRC = path.join(__dirname, 'assets')
const MANIFEST = readManifest(__dirname)
const PLUGIN_KEY = registeredKey(__dirname, MANIFEST)
const MODULE_ID = 'ui-runtime'
const VERSION = String(MANIFEST.version || '0.0.0')

export function publishModule(orcaDir) {
  return publishAssets(orcaDir, ASSETS_SRC, {
    id: MODULE_ID,
    pluginKey: PLUGIN_KEY,
    version: VERSION,
    layer: 'runtime',
    priority: 0,
    requires: {},
    scripts: ['runtime.js'],
    styles: ['runtime.css'],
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
