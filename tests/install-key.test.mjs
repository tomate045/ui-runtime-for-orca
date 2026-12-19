import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const source = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(source, 'orca-plugin.json'), 'utf8'))

test('publishModule uses the Orca installation key for Git and local installs', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-module-key-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  for (const owner of ['tomate045', manifest.publisher, 'other-owner']) {
    const key = owner + '.' + manifest.id
    const root = path.join(tmp, 'plugins', key, 'a'.repeat(64))
    fs.mkdirSync(root, { recursive: true })
    for (const entry of ['main.mjs', 'ui-module-publisher.mjs', 'orca-plugin.json', 'assets']) {
      fs.cpSync(path.join(source, entry), path.join(root, entry), { recursive: true })
    }
    const worker = await import(pathToFileURL(path.join(root, 'main.mjs')).href)
    const meta = worker.publishModule(tmp)
    assert.equal(meta.pluginKey, key)
    assert.equal(meta.version, manifest.version)
    const file = path.join(tmp, 'ui-module-loader', 'modules', key, 'module.json')
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), meta)
  }
})
