import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RUNTIME_SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'runtime.js'), 'utf8')

function createMiniDom() {
  class El {
    constructor(tag) {
      this.tagName = tag.toUpperCase()
      this.children = []
      this.parentElement = null
      this.attributes = new Map()
      this.dataset = new Proxy({}, {
        set: (t, k, v) => {
          t[k] = String(v)
          const attr = 'data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
          this.attributes.set(attr, String(v))
          return true
        },
        get: (t, k) => t[k],
      })
      this.style = {}
      this.className = ''
      this.classList = {
        add: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean))
          for (const c of cls) set.add(c)
          this.className = [...set].join(' ')
        },
        contains: (c) => this.className.split(/\s+/).includes(c),
      }
      this._text = ''
      this._listeners = new Map()
      this.offsetParent = {}
    }
    get isConnected() {
      let cur = this
      while (cur) { if (cur === doc.documentElement) return true; cur = cur.parentElement }
      return false
    }
    get firstElementChild() { return this.children[0] || null }
    get textContent() { return this._text + this.children.map((c) => c.textContent).join('') }
    set textContent(v) { this._text = String(v); this.children = [] }
    set innerHTML(v) { this._text = String(v); this.children = [] }
    setAttribute(k, v) {
      this.attributes.set(k, String(v))
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())
        this.dataset[camel] = String(v)
      }
    }
    getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null }
    appendChild(child) {
      if (child.parentElement) child.remove()
      child.parentElement = this
      this.children.push(child)
      return child
    }
    prepend(child) {
      if (child.parentElement) child.remove()
      child.parentElement = this
      this.children.unshift(child)
      return child
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child)
      if (child.parentElement) child.remove()
      const idx = this.children.indexOf(ref)
      child.parentElement = this
      if (idx < 0) this.children.push(child)
      else this.children.splice(idx, 0, child)
      return child
    }
    insertAdjacentElement(pos, child) {
      if (!this.parentElement) return child
      if (child.parentElement) child.remove()
      const siblings = this.parentElement.children
      const idx = siblings.indexOf(this)
      child.parentElement = this.parentElement
      if (pos === 'afterend') siblings.splice(idx + 1, 0, child)
      else siblings.splice(idx, 0, child)
      return child
    }
    remove() {
      if (!this.parentElement) return
      const idx = this.parentElement.children.indexOf(this)
      if (idx >= 0) this.parentElement.children.splice(idx, 1)
      this.parentElement = null
    }
    contains(target) {
      let cur = target
      while (cur) { if (cur === this) return true; cur = cur.parentElement }
      return false
    }
    addEventListener(ev, fn) {
      if (!this._listeners.has(ev)) this._listeners.set(ev, new Set())
      this._listeners.get(ev).add(fn)
    }
    removeEventListener(ev, fn) { this._listeners.get(ev)?.delete(fn) }
    dispatch(ev, obj = {}) {
      for (const fn of this._listeners.get(ev) || []) fn({ stopPropagation() {}, preventDefault() {}, target: this, ...obj })
    }
    getBoundingClientRect() { return { left: 100, right: 180, top: 400, bottom: 428, width: 80, height: 28 } }
    matches(sel) {
      const parts = sel.split(',').map((s) => s.trim())
      return parts.some((s) => {
        let m
        if (s.startsWith(':scope > ')) s = s.slice(9)
        if ((m = s.match(/^\[([^=\]]+)="([^"]*)"\]$/))) return this.getAttribute(m[1]) === m[2]
        if ((m = s.match(/^\[([^=\]]+)\]$/))) return this.attributes.has(m[1])
        if (s === '.native-chat-composer-card [data-composer-control="permissions"]') return this.getAttribute('data-composer-control') === 'permissions'
        if (s === '.native-chat-composer-card [data-composer-control="attach"]') return this.getAttribute('data-composer-control') === 'attach'
        if (s.startsWith('.')) return this.classList.contains(s.slice(1))
        if (s === 'textarea') return this.tagName === 'TEXTAREA'
        if (s === 'button') return this.tagName === 'BUTTON'
        if (s === 'div') return this.tagName === 'DIV'
        if (s === 'aside') return this.tagName === 'ASIDE'
        if (s === 'input') return this.tagName === 'INPUT'
        if (s === 'select') return this.tagName === 'SELECT'
        if (s === 'svg.lucide-copy') return this.tagName === 'SVG' && this.classList.contains('lucide-copy')
        if (s === 'button[type="submit"]') return this.tagName === 'BUTTON' && this.getAttribute('type') === 'submit'
        if (s === '.native-chat-composer-card [data-composer-control="permissions"]') return this.getAttribute('data-composer-control') === 'permissions'
        if (s === '.native-chat-composer-card [data-composer-control="attach"]') return this.getAttribute('data-composer-control') === 'attach'
        if (s === ':not([data-uir-slot-id])') return !this.attributes.has('data-uir-slot-id')
        return false
      })
    }
    closest(sel) {
      let cur = this
      while (cur) { if (cur.matches(sel)) return cur; cur = cur.parentElement }
      return null
    }
    querySelectorAll(sel) {
      if (sel.startsWith(':scope > ')) {
        const sub = sel.slice(9)
        return this.children.filter((c) => c.matches(sub))
      }
      const res = []
      const walk = (n) => {
        for (const c of n.children) {
          if (c.matches(sel)) res.push(c)
          walk(c)
        }
      }
      walk(this)
      return res
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null }
  }

  const doc = {
    documentElement: new El('html'),
    head: new El('head'),
    body: new El('body'),
    activeElement: null,
    _listeners: new Map(),
    createElement: (t) => new El(t),
    getElementById: () => null,
    querySelector: (s) => doc.body.querySelector(s) || doc.head.querySelector(s),
    querySelectorAll: (s) => [...doc.head.querySelectorAll(s), ...doc.body.querySelectorAll(s)],
    addEventListener(ev, fn) {
      if (!this._listeners.has(ev)) this._listeners.set(ev, new Set())
      this._listeners.get(ev).add(fn)
    },
    removeEventListener(ev, fn) { this._listeners.get(ev)?.delete(fn) },
    dispatch(ev, obj = {}) { for (const fn of this._listeners.get(ev) || []) fn({ preventDefault() {}, ...obj }) },
  }
  doc.documentElement.lang = 'ja'
  doc.documentElement.appendChild(doc.head)
  doc.documentElement.appendChild(doc.body)

  const store = new Map()
  let registered = null
  let observerCb = null
  const sandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 720,
      getComputedStyle: () => ({ display: 'flex' }),
      addEventListener() {},
      removeEventListener() {},
      UIModuleLoader: { register: (def) => { registered = def } },
      api: {
        plugins: {
          async getSettings({ pluginKey }) { return { values: { enabled: true, key: pluginKey } } },
          async invokeCommand(p) { return { ok: true, ...p } },
        },
      },
    },
    document: doc,
    navigator: { language: 'ja-JP' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    MutationObserver: class { constructor(cb) { observerCb = cb } observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => fn(),
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    console,
  }
  sandbox.window.window = sandbox.window
  sandbox.window.document = doc
  vm.runInNewContext(RUNTIME_SRC, sandbox)
  const runtime = registered.mount()
  return { doc, runtime, sandbox, unmount: () => registered.unmount(), store, triggerMutation: () => observerCb?.() }
}

test('named slots mount in priority order, prevent duplicates, and unmount cleanly', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  root.setAttribute('data-native-chat-session-id', 'sess-1')
  root.setAttribute('data-native-chat-working', 'false')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  taWrap.appendChild(doc.createElement('textarea'))
  const toolbar = doc.createElement('div')
  const permSlot = doc.createElement('div')
  permSlot.setAttribute('data-composer-control', 'permissions')
  toolbar.appendChild(permSlot)
  toolbar.appendChild(doc.createElement('button'))
  toolbar.appendChild(doc.createElement('button'))
  card.appendChild(taWrap)
  card.appendChild(toolbar)
  root.appendChild(card)
  doc.body.appendChild(root)

  const sidebar = doc.createElement('aside')
  const listEl = doc.createElement('div')
  listEl.setAttribute('data-compact-agent-list', 'true')
  sidebar.appendChild(listEl)
  doc.body.appendChild(sidebar)

  const d2 = runtime.slots.composerLeft({ id: 'b-late', priority: 50, render: () => doc.createElement('span') })
  const d1 = runtime.slots.composerLeft({ id: 'a-first', priority: 10, render: () => doc.createElement('span') })
  const d3 = runtime.slots.composerOverlay({ id: 'ghost', priority: 20, render: () => doc.createElement('div') })
  const d4 = runtime.slots.sidebarTop({ id: 'sb-top', priority: 10, render: () => doc.createElement('div') })
  runtime.slots.refresh()
  runtime.slots.refresh()

  const permChildren = permSlot.querySelectorAll(':scope > [data-uir-slot-id]')
  assert.equal(permChildren.length, 2)
  assert.equal(permChildren[0].dataset.uirSlotId, 'a-first')
  assert.equal(permChildren[1].dataset.uirSlotId, 'b-late')
  assert.equal(taWrap.querySelectorAll('[data-uir-slot-id="ghost"]').length, 1)
  assert.equal(sidebar.querySelectorAll('[data-uir-slot-id="sb-top"]').length, 1)

  d1(); d2(); d3(); d4()
  assert.equal(permSlot.querySelectorAll('[data-uir-slot-id]').length, 0)
  unmount()
})

test('orca.getActiveChat and onChatChange detect working state and session transitions', () => {
  const { doc, runtime, unmount, triggerMutation } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  root.setAttribute('data-native-chat-session-id', 's1')
  root.setAttribute('data-native-chat-working', 'false')
  doc.body.appendChild(root)

  const events = []
  const off = runtime.orca.onChatChange((snap) => events.push(snap), { immediate: true })
  assert.equal(events.length, 1)
  assert.equal(events[0].sessionId, 's1')
  assert.equal(events[0].isWorking, false)

  root.setAttribute('data-native-chat-working', 'true')
  triggerMutation()
  assert.equal(events.length, 2)
  assert.equal(events[1].isWorking, true)
  off()
  unmount()
})

test('styles.inject preserves runtime < theme < feature < override order', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const r1 = runtime.styles.inject('feat-a', '.a{}', { layer: 'feature' })
  const r2 = runtime.styles.inject('rt-a', '.r{}', { layer: 'runtime' })
  const r3 = runtime.styles.inject('ov-a', '.o{}', { layer: 'override' })
  const r4 = runtime.styles.inject('th-a', '.t{}', { layer: 'theme' })

  const order = doc.head.querySelectorAll('[data-uml-style]').map((el) => el.dataset.umlStyle)
  assert.deepEqual(order, ['rt-a', 'th-a', 'feat-a', 'ov-a'])
  r1(); r2(); r3(); r4()
  assert.equal(doc.head.querySelectorAll('[data-uml-style]').length, 0)
  unmount()
})

test('ui.toast deduplicates by key and supports action button, storage migrates legacy oul prefix', () => {
  const { doc, runtime, store, unmount } = createMiniDom()
  let clicked = false
  const t1 = runtime.ui.toast({ key: 'k1', title: 'First', autoCloseMs: 0 })
  runtime.ui.toast({ key: 'k1', title: 'Updated', autoCloseMs: 0, action: { label: 'Undo', onClick: () => { clicked = true } } })
  const toasts = doc.body.querySelectorAll('.uir-toast')
  assert.equal(toasts.length, 1)
  assert.match(toasts[0].textContent, /Updated/)
  const btn = toasts[0].querySelector('button')
  btn.dispatch('click')
  assert.equal(clicked, true)
  t1.close()

  store.set('oul:demo:flag', JSON.stringify(42))
  const st = runtime.storage('demo')
  assert.equal(st.get('flag'), 42)
  st.set('flag', 99)
  assert.equal(st.get('flag'), 99)
  assert.equal(runtime.i18n.t('日本語', 'English'), '日本語')
  unmount()
})

test('ui.confirm and ui.prompt resolve user choice, ui.settings creates controls, bus & checkHealth work', async () => {
  const { doc, runtime, unmount } = createMiniDom()

  // settings.get unwraps Orca { values } payload
  const vals = await runtime.settings.get('tomathinn.demo')
  assert.deepEqual(vals, { enabled: true, key: 'tomathinn.demo' })

  // bus on / once / emit
  const received = []
  const off = runtime.bus.on('demo:evt', (p) => received.push(['on', p]))
  runtime.bus.once('demo:evt', (p) => received.push(['once', p]))
  runtime.bus.emit('demo:evt', 1)
  runtime.bus.emit('demo:evt', 2)
  off()
  runtime.bus.emit('demo:evt', 3)
  assert.deepEqual(received, [['on', 1], ['once', 1], ['on', 2]])

  // ui.confirm
  const pConfirm = runtime.ui.confirm({ title: 'Delete?', confirmLabel: 'Yes', cancelLabel: 'No', danger: true })
  const okBtn = doc.body.querySelector('.uir-dialog-confirm')
  assert.ok(okBtn)
  okBtn.dispatch('click')
  assert.equal(await pConfirm, true)

  // ui.prompt
  const pPrompt = runtime.ui.prompt({ title: 'Rename', defaultValue: 'Old' })
  const inp = doc.body.querySelector('input')
  inp.value = 'New Name'
  doc.body.querySelector('.uir-dialog-confirm').dispatch('click')
  assert.equal(await pPrompt, 'New Name')

  // ui.settings controls
  let toggled = false
  const tog = runtime.ui.settings.createToggle({ checked: false, onChange: (v) => { toggled = v } })
  tog.dispatch('click')
  assert.equal(toggled, true)
  const row = runtime.ui.settings.createRow({ label: 'Mode', control: tog })
  assert.match(row.textContent, /Mode/)

  // orca.checkHealth
  const health = runtime.orca.checkHealth()
  assert.equal(health.ok, true)
  assert.equal(typeof health.checks.nativeChatRoot, 'number')
  unmount()
})
