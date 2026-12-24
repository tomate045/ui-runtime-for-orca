// 実機の Orca の部品（NativeChatComposer）を隔離したブラウザへ載せ、loadChatComposer() の約束事を確かめる。
//   node tests/native-composer.mjs [スクリーンショットの保存先]
import http from 'node:http'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const ORCA = path.join(process.env.LOCALAPPDATA ?? '', 'Programs/orca/resources/app.asar.unpacked/out/renderer')
if (!fs.existsSync(EDGE) || !fs.existsSync(ORCA)) { console.log('SKIP: Edge か Orca がありません'); process.exit(0) }
const names = fs.readdirSync(path.join(ORCA, 'assets'))
const files = { composer: names.find((n) => /^NativeChatComposer-.*\.js$/.test(n)), appearance: names.find((n) => /^use-native-chat-store-appearance-style-.*\.js$/.test(n)),
  drop: names.find((n) => /^use-native-chat-picker-state-.*\.js$/.test(n)) }
// 実機では App 起動後に client-*.js の追加チャンクも動的に modulepreload されるため、同条件で短縮 export 名の衝突を検知する。
const extraPreloads = names.filter((n) => /^client-[\w$-]+\.js$/.test(n))
  .map((n) => `<link rel="modulepreload" crossorigin href="./assets/${n}">`).join('')
const links = fs.readFileSync(path.join(ORCA, 'index.html'), 'utf8').match(/<link rel="(?:stylesheet|modulepreload)"[^>]*>/g).join('') + extraPreloads
const cue = path.join(HERE, '../../Chat UI Enhance/assets/chat-ui-enhance.css')

const inPage = async (files) => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const until = async (fn) => { for (let i = 0; i < 200; i++) { const value = fn(); if (value) return value; await wait(20) } throw Error('timeout: ' + fn) }
  const composer = await UIRuntime.orca.loadChatComposer(async (args) => (window.op = args.op, { ok: true, files }))
  if (composer.missing.length) return { missing: composer.missing }
  const catalog = { origin: 'runtime', listingNamesConfiguredModel: true, models: [
    { id: 'opus', label: 'Opus 5.6', isDefault: true, efforts: [{ value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }] }, { id: 'sonnet', label: 'Sonnet 5.6' }] }
  const view = { picks: {}, agent: 'claude', sent: [], drafts: [], results: [] }
  const options = () => composer.optionsFor({ agent: view.agent, target: { kind: 'local' }, settings: {}, catalog, picks: view.picks })
  const host = document.getElementById('host')
  const content = document.createElement('main'), slot = document.createElement('section')
  content.append('見出し', slot)
  host.append(content)
  let handle
  const mount = (initialText) => {
    handle = composer.mount(host, { content, slot, className: 'relative',
      initialText, read: () => ({ scope: 'cue:test', agent: view.agent, worktreeId: 'w', target: { kind: 'local' }, environmentId: null, options: view.options ??= options(), canSwitchAgent: true }),
      send: (text, images, extra) => { view.sent.push([text, images.map((i) => i.path), extra ?? null]); return new Promise((resolve) => { view.resolve = resolve }) },
      setOption: (id, value) => { view.picks = { ...view.picks, [id]: value }; view.options = options(); handle.update() },
      switchAgent: async (agent) => { view.agent = agent; view.options = options(); handle.update(); return true },
      onDraftChange: (text) => view.drafts.push(text), onFail: (error) => { view.failed = String(error?.stack ?? error) },
    })
  }
  const editor = () => host.querySelector('[data-native-chat-prompt-editor]')
  const labels = () => [...host.querySelectorAll('button')].map((el) => el.getAttribute('aria-label'))
  const type = async (text) => { handle.focus(); await wait(50); document.execCommand('insertText', false, text); await wait(80) }
  const enter = async (options) => { editor().dispatchEvent(new KeyboardEvent('keydown', { ...options, key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true })); await wait(80) }
  const out = { errors: window.errors }
  mount('前回の続き')
  await until(() => view.failed || (editor() && labels().length > 3))
  if (view.failed) return { failed: view.failed }
  await wait(150)
  out.restored = handle.text()
  out.labels = labels()
  out.style = getComputedStyle(content).getPropertyValue('--chat-content-max-width').trim()
  const picked = composer.optionsFor({ agent: 'claude', target: { kind: 'local' }, settings: { agentPermissionDefault: 'ask' }, catalog, picks: { model: 'opus', effort: 'high' } })
  out.options = Object.fromEntries(picked.map((o) => [o.id, o.kind.currentValue]))
  host.querySelector('[data-composer-control="permissions"] button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }))
  const items = await until(() => { const found = [...document.querySelectorAll('[role^="menuitem"]')]; return found.length && found })
  out.permissionItems = items.length
  items.find((el) => /Full access/.test(el.textContent)).click()
  await until(() => view.picks.permissionMode)
  out.picks = view.picks
  await wait(300)
  out.permissionLabel = labels().find((label) => /^Permissions/.test(label ?? ''))
  // 画面のどこへ落としても、純正の「落とせる範囲」が受ける
  const drag = (type) => { const data = new DataTransfer(); data.items.add(new File(['x'], 'a.txt')); const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }); content.dispatchEvent(event); return event.defaultPrevented }
  drag('dragenter'); out.drop = [drag('dragover'), (await until(() => /Drop to attach/.test(host.textContent) && ['shown']))[0]]
  document.dispatchEvent(new Event('dragend')); await wait(50)
  // エージェントの設定がない（端末専用など）ときも落ちない
  view.agent = 'opencode'; view.options = options(); handle.update(); await wait(150); out.other = labels().length
  view.agent = 'claude'; view.options = options(); handle.update(); await wait(150)
  window.ready = true
  await until(() => window.continueTest)
  // 失敗したら下書きが戻る。画面を閉じたあとでも同じ
  await enter(); out.pending = [handle.text(), view.sent.length]
  view.resolve(false); await wait(150); out.failed = handle.text()
  await enter({ ctrlKey: true }); out.ctrl = view.sent.length; handle.unmount(); view.resolve(false); await wait(150)
  mount(''); await until(editor); await wait(150); out.reopened = handle.text()
  await type('。追記'); out.draft = view.drafts.at(-1)
  // 添付は純正のボタンから。画像は一覧に、ほかのファイルは文章中のパスになる。送信に失敗したらどちらも戻る
  const attached = () => slot.querySelector('[data-native-chat-composer-attachments]')?.childElementCount ?? 0
  host.querySelector('[aria-label="Attach file"]').click()
  await until(() => attached() && handle.text().includes('メモ.md'))
  await enter(); out.attached = [view.sent.at(-1)[1], attached()]
  view.resolve(false); await wait(150); out.attached.push(attached(), handle.text().includes('メモ.md'), handle.isEmpty())
  await enter(); view.resolve(true); await wait(150); out.sent = view.sent.at(-1); out.cleared = [handle.text(), handle.isEmpty()]
  handle.unmount(); out.left = host.childElementCount; out.op = window.op
  return out
}

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">${links}<link rel="stylesheet" href="/cue.css"><script>
const stub = (p) => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : k === 'toJSON' ? () => null : stub(p + '.' + String(k)), apply: () => /\\.on[A-Z]/.test(p) ? () => {} : Promise.resolve(undefined) })
window.api = new Proxy({ shell: new Proxy({ pickAttachments: async () => ['E:/資料/shot.png', 'E:/資料/メモ.md'] }, { get: (o, k) => o[k] ?? stub('shell.' + String(k)) }), fs: new Proxy({ stat: async () => ({ size: 10, isDirectory: false, isFile: true, mtimeMs: 1 }), storeLocalChatImage: async (p) => ({ ok: true, path: p }) }, { get: (o, k) => o[k] ?? stub('fs.' + String(k)) }) }, { get: (o, k) => o[k] ?? stub('api.' + String(k)) }); window.errors = []
addEventListener('error', (e) => errors.push(e.message)); addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.stack || e.reason)))
window.UIModuleLoader = { register(mod) { mod.mount({}) } }</script><script src="/runtime.js"></script></head>
<body style="margin:0"><div id="host" style="padding:40px 24px"></div><script type="module">
(${inPage})(${JSON.stringify(files)}).then((value) => { window.done = JSON.stringify(value) }, (error) => { window.done = JSON.stringify({ failed: String(error?.stack ?? error) }) })</script></body></html>`
const types = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }
const server = http.createServer((request, response) => {
  const url = decodeURIComponent(new URL(request.url, 'http://x').pathname)
  if (url === '/') return response.writeHead(200, { 'content-type': 'text/html' }).end(page)
  const file = url === '/runtime.js' ? path.join(HERE, '../assets/runtime.js') : url === '/cue.css' ? cue : path.join(ORCA, url)
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(response)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'uir-composer-'))
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--window-size=1000,520', '--user-data-dir=' + profile, 'about:blank'])
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
try {
  const socketUrl = await new Promise((resolve) => { let text = ''; edge.stderr.on('data', (chunk) => { text += chunk; const hit = text.match(/ws:\/\/\S+/); if (hit) resolve(hit[0]) }) })
  const tab = (await (await fetch('http://' + new URL(socketUrl).host + '/json')).json()).find((item) => item.type === 'page')
  const socket = new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise((resolve) => { socket.onopen = resolve })
  let id = 0
  const waiting = new Map()
  socket.onmessage = ({ data }) => { const message = JSON.parse(data); waiting.get(message.id)?.(message.result) }
  const call = (method, params = {}) => new Promise((resolve) => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })) })
  const evaluate = async (expression) => (await call('Runtime.evaluate', { expression, returnByValue: true })).result?.value
  const poll = async (expression) => { for (let i = 0; i < 150; i++) { const value = await evaluate(expression); if (value) return value; await sleep(100) } return null }
  await call('Page.enable')
  await call('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` })
  await poll('window.ready || window.done')
  if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], 'native-composer.png'), Buffer.from((await call('Page.captureScreenshot')).data, 'base64'))
  await evaluate('window.continueTest = true')
  const out = JSON.parse(await poll('window.done') ?? '{"failed":"timeout"}')
  if (process.env.DEBUG) console.log(JSON.stringify(out, null, 1))
  assert.equal(out.missing, undefined, 'Orca の部品が見つからない: ' + out.missing)
  assert.equal(out.failed && !out.labels ? out.failed : undefined, undefined)
  assert.equal(out.op, 'resolve-chat-composer')
  assert.equal(out.restored, '前回の続き')
  for (const name of [/Attach file/, /^Permissions/, /Opus 5\.6/, /^Send$/]) assert.ok(out.labels.some((label) => name.test(label ?? '')), name + ' がない: ' + out.labels)
  assert.deepEqual(out.drop, [true, 'shown'])
  assert.ok(out.other >= 3)
  assert.equal(out.style, '46rem', '会話の幅の設定を引き継ぐ')
  assert.deepEqual(out.options, { model: 'opus', effort: 'high', permissionMode: 'ask' })
  assert.deepEqual(out.picks, { permissionMode: 'full-access' })
  assert.match(out.permissionLabel, /Full access/)
  assert.deepEqual([out.pending, out.failed, out.reopened], [['', 1], '前回の続き', '前回の続き'])
  assert.equal(out.ctrl, 2, 'Ctrl+Enter でも送信できる')
  assert.equal(out.draft, '前回の続き。追記')
  assert.match(out.sent[0], /^前回の続き。追記.*メモ\.md/s)
  assert.deepEqual(out.sent[1], ['E:/資料/shot.png'])
  assert.deepEqual(out.attached, [['E:/資料/shot.png'], 0, 1, true, false])
  assert.deepEqual([out.cleared, out.left], [['', true], 0])
  assert.deepEqual(out.errors, [])
  console.log('native-composer: ok')
  socket.close()
} finally {
  edge.kill()
  server.close()
  await sleep(300)
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }) } catch {}
}
process.exit()
