import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RUNTIME_SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'runtime.js'), 'utf8')

function createMiniDom({ deferRaf = false } = {}) {
  class El {
    constructor(tag) {
      this.nodeType = 1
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
    get childElementCount() { return this.children.length }
    get nextElementSibling() {
      const siblings = this.parentElement?.children
      return siblings?.[siblings.indexOf(this) + 1] || null
    }
    after(node) { this.insertAdjacentElement('afterend', node) }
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
    focus() { doc.activeElement = this }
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
  let observerOptions = null
  let nextRafId = 1
  const pendingRafs = new Map()
  const cancelledRafIds = []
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
    MutationObserver: class {
      constructor(cb) { observerCb = cb }
      observe(_target, opts) { observerOptions = opts }
      disconnect() {}
    },
    requestAnimationFrame: (fn) => {
      const id = nextRafId++
      if (deferRaf) {
        pendingRafs.set(id, fn)
      } else {
        fn()
      }
      return id
    },
    cancelAnimationFrame: (id) => {
      cancelledRafIds.push(id)
      pendingRafs.delete(id)
    },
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
  return {
    doc,
    runtime,
    sandbox,
    remount: () => registered.mount(),
    unmount: () => registered.unmount(),
    store,
    triggerMutation: records => observerCb?.(records),
    observerOptions,
    pendingRafs,
    cancelledRafIds,
  }
}

test('named slots mount in priority order, prevent duplicates, and unmount cleanly', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  root.setAttribute('data-session-id', 'sess-1')
  root.setAttribute('data-native-chat-working', 'false')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  const ta = doc.createElement('textarea'); ta.setAttribute('data-native-chat-prompt-editor', 'true')
  taWrap.appendChild(ta)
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
  root.setAttribute('data-session-id', 's1')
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

  store.set('uml:demo:flag', JSON.stringify(42))
  const st = runtime.storage('demo')
  assert.equal(st.get('flag'), 42)
  st.set('flag', 99)
  assert.equal(st.get('flag'), 99)
  unmount()
})

test('unmount() cancels pending requestAnimationFrame, blocks post-unmount onDomChange, and observer watches alt/aria-label', () => {
  const { runtime, unmount, triggerMutation, observerOptions, pendingRafs, cancelledRafIds } = createMiniDom({ deferRaf: true })
  assert.ok(observerOptions?.attributeFilter?.includes('alt'))
  assert.ok(observerOptions?.attributeFilter?.includes('aria-label'))

  // Drain initial mount tick
  for (const [id, fn] of [...pendingRafs.entries()]) {
    pendingRafs.delete(id)
    fn()
  }

  let domCalls = 0
  runtime.onDomChange(() => { domCalls++ })

  triggerMutation()
  assert.equal(pendingRafs.size, 1)
  const [[pendingId, pendingFn]] = [...pendingRafs.entries()]

  unmount()
  assert.ok(cancelledRafIds.includes(pendingId))
  assert.equal(pendingRafs.size, 0)

  // Even if a stale RAF callback somehow fires after unmount, mounted guard blocks it
  pendingFn()
  assert.equal(domCalls, 0)
})

test('unmount() tears down registered slots and open confirm() dialogs without listener leaks', async () => {
  const { doc, runtime, unmount } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  const ta = doc.createElement('textarea'); ta.setAttribute('data-native-chat-prompt-editor', 'true')
  taWrap.appendChild(ta)
  const toolbar = doc.createElement('div')
  toolbar.appendChild(doc.createElement('button'))
  toolbar.appendChild(doc.createElement('button'))
  card.appendChild(taWrap)
  card.appendChild(toolbar)
  root.appendChild(card)
  doc.body.appendChild(root)

  let slotUnmounted = false
  runtime.slots.composerLeft({
    id: 'leak-check',
    priority: 10,
    render: () => doc.createElement('span'),
    unmount: () => { slotUnmounted = true },
  })
  runtime.slots.refresh()
  assert.equal(root.querySelectorAll('[data-uir-slot-id="leak-check"]').length, 1)

  const keyListenersBefore = doc._listeners.get('keydown')?.size || 0
  const confirmPromise = runtime.ui.confirm({ title: 'Pending?' })
  assert.equal(doc.body.querySelectorAll('.uir-dialog-backdrop').length, 1)
  assert.equal(doc._listeners.get('keydown')?.size, keyListenersBefore + 1)

  unmount()

  assert.equal(slotUnmounted, true)
  assert.equal(root.querySelectorAll('[data-uir-slot-id="leak-check"]').length, 0)
  assert.equal(doc.body.querySelectorAll('.uir-dialog-backdrop').length, 0)
  assert.equal(doc._listeners.get('keydown')?.size || 0, 0)
  assert.equal(await confirmPromise, false)
})

test('syncSlots caches composer lookups within a single flush pass across multiple slots', () => {
  const { doc, runtime, sandbox, unmount, triggerMutation } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  const ta = doc.createElement('textarea'); ta.setAttribute('data-native-chat-prompt-editor', 'true')
  taWrap.appendChild(ta)
  const toolbar = doc.createElement('div')
  toolbar.appendChild(doc.createElement('button'))
  toolbar.appendChild(doc.createElement('button'))
  card.appendChild(taWrap)
  card.appendChild(toolbar)
  root.appendChild(card)
  doc.body.appendChild(root)

  runtime.slots.composerLeft({ id: 'slot-l1', priority: 10, render: () => doc.createElement('span') })
  runtime.slots.composerLeft({ id: 'slot-l2', priority: 20, render: () => doc.createElement('span') })
  runtime.slots.composerRight({ id: 'slot-r1', priority: 10, render: () => doc.createElement('span') })
  runtime.slots.composerOverlay({ id: 'slot-o1', priority: 10, render: () => doc.createElement('div') })

  let styleCalls = 0
  sandbox.window.getComputedStyle = () => {
    styleCalls++
    return { display: 'flex' }
  }

  // Baseline: a single uncached composer lookup
  runtime.orca.getComposers()
  const singleLookupCalls = styleCalls
  assert.ok(singleLookupCalls > 0)

  // Flush with all 4 slots targeting composer.left (x2), composer.right, and composer.overlay
  styleCalls = 0
  triggerMutation()
  assert.equal(styleCalls, singleLookupCalls, `expected 1 cached lookup (${singleLookupCalls} calls), got ${styleCalls}`)
  assert.equal(root.querySelectorAll('[data-uir-slot-id]').length, 4)
  unmount()
})

test('orca.findReactProps walks ancestor fibers and ui.toast supports actions array', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const el = doc.createElement('div')
  el.__reactFiber$test = {
    memoizedProps: { label: 'leaf' },
    return: {
      memoizedProps: { sessionId: 'sess-99', mode: 'auto' },
      return: null,
    },
  }
  assert.equal(runtime.orca.fiberPropsOf(el)?.label, 'leaf')
  assert.equal(runtime.orca.findReactProps(el, (p) => Boolean(p.sessionId))?.sessionId, 'sess-99')

  const hits = []
  runtime.ui.toast({
    key: 'multi',
    title: 'Choose',
    autoCloseMs: 0,
    actions: [
      { label: 'Retry', onClick: () => hits.push('retry') },
      { label: 'Dismiss', onClick: () => hits.push('dismiss') },
    ],
  })
  const btns = doc.body.querySelectorAll('.uir-toast-action')
  assert.equal(btns.length, 2)
  btns[1].dispatch('click')
  assert.deepEqual(hits, ['dismiss'])
  unmount()
})

test('ui.openPopoverPanel opens dialog, toggles closed, supports reposition, and closes on close()', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const trigger = doc.createElement('button')
  trigger.getBoundingClientRect = () => ({ left: 100, right: 180, top: 680, bottom: 700, width: 80, height: 20 })
  doc.body.appendChild(trigger)

  let closed = 0
  const handle = runtime.ui.openPopoverPanel({
    trigger,
    ariaLabel: 'Usage Detail',
    className: 'custom-usage',
    side: 'top',
    content(panel) {
      panel.getBoundingClientRect = () => ({ left: 0, right: 280, top: 0, bottom: 160, width: 280, height: 160 })
      const p = doc.createElement('div')
      p.textContent = '5h 42%'
      panel.appendChild(p)
    },
    onClose() { closed++ },
  })
  assert.ok(handle)
  assert.equal(handle.isOpen(), true)
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog')
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  assert.ok(handle.el.classList.contains('uir-popover'))
  assert.ok(handle.el.classList.contains('custom-usage'))
  assert.equal(handle.el.textContent, '5h 42%')

  handle.reposition()
  assert.equal(handle.el.style.left, '100px')

  const toggled = runtime.ui.openPopoverPanel({ trigger, content: 'again' })
  assert.equal(toggled, null)
  assert.equal(handle.isOpen(), false)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  assert.equal(closed, 1)

  let exiting
  const h2 = runtime.ui.openPopoverPanel({ trigger, content: 'second', exit(el) {
    exiting = el
    return { finished: Promise.resolve() }
  } })
  assert.equal(h2.el.dataset.placement, 'top')
  assert.equal(h2.isOpen(), true)
  h2.close()
  assert.equal(exiting, h2.el)
  assert.equal(exiting.inert, true)
  assert.equal(h2.isOpen(), false)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  unmount()
})

test('picker and panel share placement but keep separate styles and text content', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const trigger = doc.createElement('button')
  trigger.getBoundingClientRect = () => ({ left: -20, top: 2, bottom: 25, right: 20 })
  for (const variant of ['picker', 'panel']) {
    const handle = runtime.ui.openPopoverPanel({ trigger, variant, content: '<b>text</b>' })
    assert.ok(handle.el.classList.contains('uir-' + variant))
    assert.equal(handle.el.textContent, '<b>text</b>')
    assert.equal(handle.el.style.left, '8px')
    assert.equal(handle.el.style.top, '33px')
    handle.close()
  }
  const select = runtime.ui.settings.createSelect({ className: 'cue-ps-select cue-ps-select-sm' })
  assert.ok(select.classList.contains('uir-select'))
  assert.ok(select.classList.contains('cue-ps-select-sm'))
  unmount()
})

test('statusBar orders slots after native usage and remounts on replacement', () => {
  const { runtime, doc, unmount } = createMiniDom()
  const bar = doc.createElement('div')
  bar.setAttribute('data-orca-status-bar', '')
  doc.body.appendChild(bar)
  const native = doc.createElement('button')
  native.setAttribute('data-usage-trigger', '')
  const add = (id, priority) => runtime.slots.statusBar({ id, priority, render: () => doc.createElement('span') })
  const off = add('second', 20)
  add('first', 10)
  bar.appendChild(native)
  runtime.slots.refresh()
  runtime.slots.refresh()
  assert.deepEqual(bar.children.map(n => n.dataset.uirSlotId), [undefined, 'first', 'second'])
  const next = doc.createElement('div')
  next.setAttribute('data-orca-status-bar', '')
  bar.remove()
  doc.body.appendChild(next)
  runtime.slots.refresh()
  off()
  assert.equal(next.childElementCount, 1)
  assert.equal(next.firstElementChild.dataset.uirSlotId, 'first')
  unmount()
  assert.equal(next.childElementCount, 0)
})

test('DOM selection skips own edits and detects insertion of a matching subtree', () => {
  const { runtime, doc, triggerMutation, unmount } = createMiniDom()
  const bar = doc.createElement('div')
  bar.className = 'bar'
  const child = doc.createElement('span')
  child.className = 'own'
  bar.appendChild(child)
  let count = 0
  const off = runtime.onDomChange(() => count++, { selector: '.bar', ignore: '.own' })
  const edit = (target, ...addedNodes) => triggerMutation([{ target, addedNodes, removedNodes: [] }])
  edit(child)
  edit(doc.body)
  assert.equal(count, 0)
  edit(doc.body, bar)
  edit(bar)
  assert.equal(count, 2)
  off()
  edit(bar)
  assert.equal(count, 2)
  unmount()
})

test('usage chips bound percentages and allow theme classes and explicit countdowns', () => {
  const { runtime, unmount } = createMiniDom()
  const chip = runtime.ui.usageChip({ label: '5h', percent: 125, countdown: '1h', classes: { track: 'cue-ut' } })
  assert.equal(chip.querySelector('.cue-ut').firstElementChild.style.width, '100%')
  assert.ok(chip.querySelector('.cue-ut').classList.contains('bad'))
  assert.equal(chip.textContent, '5h100%1h')
  assert.equal(runtime.ui.formatResetCountdown('invalid'), '')
  unmount()
})

test('context menu skips empty groups and stale handles cannot close a new menu', () => {
  const { runtime, doc, unmount } = createMiniDom()
  let ran = false
  const open = () => runtime.ui.openContextMenu({ x: 1, y: 1,
    groups: [[], [{ label: 'one' }], [], [{ label: 'two', danger: true, onSelect() { ran = true } }], []] })
  const first = open()
  const next = open()
  first.close()
  assert.equal(next.el.isConnected, true)
  assert.equal(next.el.querySelectorAll('[role="separator"]').length, 1)
  next.el.querySelector('.uir-danger').dispatch('click')
  assert.equal(ran, true)
  assert.equal(next.el.isConnected, false)
  unmount()
})

test('settings poller only runs while settings view is mounted and composer lookup skips non-toolbar rows', () => {
  const { doc, runtime, sandbox, triggerMutation, unmount } = createMiniDom()
  let activeIntervals = 0
  let nextId = 1
  const origSetInterval = sandbox.setInterval
  const origClearInterval = sandbox.clearInterval
  sandbox.setInterval = () => { activeIntervals++; return nextId++ }
  sandbox.clearInterval = () => { activeIntervals = Math.max(0, activeIntervals - 1) }

  const off = runtime.settings.onRefresh(() => {})
  assert.equal(activeIntervals, 0)

  const shell = doc.createElement('div')
  shell.classList.add('settings-view-shell')
  doc.body.appendChild(shell)
  triggerMutation([{ target: doc.body, addedNodes: [shell], removedNodes: [] }])
  assert.equal(activeIntervals, 1)

  shell.remove()
  triggerMutation([{ target: doc.body, addedNodes: [], removedNodes: [shell] }])
  assert.equal(activeIntervals, 0)
  off()

  sandbox.setInterval = origSetInterval
  sandbox.clearInterval = origClearInterval

  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  const ta = doc.createElement('textarea'); ta.setAttribute('data-native-chat-prompt-editor', 'true')
  taWrap.appendChild(ta)
  const singleBtnRow = doc.createElement('div')
  singleBtnRow.appendChild(doc.createElement('button'))
  const toolbar = doc.createElement('div')
  toolbar.appendChild(doc.createElement('button'))
  toolbar.appendChild(doc.createElement('button'))
  card.appendChild(taWrap)
  card.appendChild(singleBtnRow)
  card.appendChild(toolbar)
  root.appendChild(card)
  doc.body.appendChild(root)

  const styledNodes = []
  sandbox.window.getComputedStyle = (node) => {
    styledNodes.push(node)
    return { display: 'flex' }
  }
  const composers = runtime.orca.getComposers()
  assert.equal(composers.length, 1)
  assert.equal(composers[0].toolbar, toolbar)
  assert.deepEqual(styledNodes, [toolbar])
  unmount()
})

test('dialog protects IME Enter and focuses cancel on dangerous confirm', async () => {
  const { doc, runtime, unmount } = createMiniDom()

  const promptPromise = runtime.ui.prompt({ title: 'Rename', defaultValue: '日本語' })
  const input = doc.querySelector('.uir-input')
  assert.equal(doc.activeElement, input)
  doc.dispatch('keydown', { key: 'Enter', isComposing: true })
  assert.equal(doc.querySelector('.uir-dialog') !== null, true)
  doc.dispatch('keydown', { key: 'Enter', isComposing: false, keyCode: 229 })
  assert.equal(doc.querySelector('.uir-dialog') !== null, true)
  doc.dispatch('keydown', { key: 'Enter', isComposing: false, keyCode: 13 })
  assert.equal(await promptPromise, '日本語')

  const dangerPromise = runtime.ui.confirm({ title: 'Delete?', danger: true })
  const dangerDialog = doc.querySelector('.uir-dialog')
  assert.equal(dangerDialog.getAttribute('role'), 'alertdialog')
  assert.equal(doc.activeElement, doc.querySelector('.uir-dialog-cancel'))
  doc.dispatch('keydown', { key: 'Escape' })
  assert.equal(await dangerPromise, false)

  const normalPromise = runtime.ui.confirm({ title: 'Proceed?' })
  assert.equal(doc.querySelector('.uir-dialog').getAttribute('role'), 'dialog')
  assert.equal(doc.activeElement, doc.querySelector('.uir-dialog-confirm'))
  doc.dispatch('keydown', { key: 'Escape' })
  assert.equal(await normalPromise, false)

  unmount()
})

test('extractChatMeta resolves ancestor React Fiber props and composer scope, and onChatChange tracks paneKey', () => {
  const { doc, runtime, triggerMutation, unmount } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  const scope = doc.createElement('div')
  scope.dataset.nativeChatComposerScope = 'scope-fallback'
  root.appendChild(scope)
  doc.body.appendChild(root)

  const parentFiber = {
    memoizedProps: {
      session: { sessionId: 'sess-fiber-1', model: 'gpt-5', worktreeId: 'wt-1' },
      paneKey: 'pane-a',
      activeAgent: 'codex',
      provider: 'openai',
    },
    return: null,
  }
  root.__reactFiber$test = { memoizedProps: {}, return: parentFiber }

  const changes = []
  runtime.orca.onChatChange((snap) => changes.push(snap), { immediate: true })
  assert.equal(changes.length, 1)
  assert.equal(changes[0].sessionId, 'sess-fiber-1')
  assert.equal(changes[0].paneKey, 'pane-a')
  assert.equal(changes[0].agent, 'codex')
  assert.equal(changes[0].provider, 'openai')
  assert.equal(changes[0].model, 'gpt-5')
  assert.equal(changes[0].worktreeId, 'wt-1')

  parentFiber.memoizedProps = {
    ...parentFiber.memoizedProps,
    paneKey: 'pane-b',
  }
  triggerMutation([{ target: root, addedNodes: [], removedNodes: [] }])
  assert.equal(changes.length, 2)
  assert.equal(changes[1].paneKey, 'pane-b')

  unmount()
})

test('unmount clears active toasts/timers and suppresses in-flight settings watcher callbacks', async () => {
  const { doc, runtime, sandbox, unmount } = createMiniDom()
  const clearedTimers = []
  let nextTimerId = 100
  sandbox.setTimeout = () => nextTimerId++
  sandbox.clearTimeout = (id) => clearedTimers.push(id)

  runtime.ui.toast({ key: 't1', title: 'Hello', autoCloseMs: 5000 })
  assert.ok(doc.querySelector('.uir-toasts'))
  assert.ok(doc.querySelector('.uir-toast'))

  let resolveFirst
  let resolveSecond
  let callCount = 0
  sandbox.window.api = {
    plugins: {
      getSettings: () => new Promise((resolve) => {
        callCount++
        if (callCount === 1) resolveFirst = resolve
        else resolveSecond = resolve
      }),
    },
  }
  const watcherCalls = []
  runtime.settings.watch('test.plugin', (v) => watcherCalls.push(v))
  resolveFirst({ values: { a: 1 } })
  await Promise.resolve()

  const secondPromise = runtime.settings.get('test.plugin')
  unmount()

  assert.equal(doc.querySelector('.uir-toasts'), null)
  assert.ok(clearedTimers.length >= 1)

  resolveSecond({ values: { a: 2 } })
  const res = await secondPromise
  assert.equal(res, null)
  assert.equal(watcherCalls.length, 0)
})

test('openPopoverMenu escapes HTML in label and description', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const trigger = doc.createElement('button')
  doc.body.appendChild(trigger)
  runtime.ui.openPopoverMenu({
    trigger,
    items: [
      { label: '<img src=x onerror=alert(1)> & "test"', description: '<b>desc</b>' },
    ],
  })
  const btn = doc.querySelector('.uir-menu-item')
  assert.ok(btn)
  assert.ok(btn.textContent.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;test&quot;'))
  assert.ok(btn.textContent.includes('&lt;b&gt;desc&lt;/b&gt;'))
  assert.ok(!btn.textContent.includes('<img'))
  unmount()
})

test('openContextMenu applies uir-menu-item to custom menuitem buttons and keeps uir-menu-separator', () => {
  const { doc, runtime, unmount } = createMiniDom()
  const customBtn = doc.createElement('button')
  customBtn.setAttribute('role', 'menuitem')
  customBtn.className = 'custom-item'
  const secondBtn = doc.createElement('button')
  secondBtn.setAttribute('role', 'menuitem')
  const handle = runtime.ui.openContextMenu({
    x: 20,
    y: 30,
    groups: [[customBtn], [secondBtn]],
    separatorClass: 'custom-sep',
  })
  assert.ok(handle)
  assert.ok(handle.el.classList.contains('uir-menu'))
  assert.ok(handle.el.classList.contains('uir-context'))
  assert.ok(customBtn.classList.contains('uir-menu-item'))
  assert.ok(customBtn.classList.contains('custom-item'))
  assert.ok(secondBtn.classList.contains('uir-menu-item'))
  const sep = handle.el.querySelector('[role="separator"]')
  assert.ok(sep)
  assert.ok(sep.classList.contains('uir-menu-separator'))
  assert.ok(sep.classList.contains('custom-sep'))
  handle.close()
  unmount()
})

test('UI Runtime main.mjs activate/deactivate tracks and disposes listeners and commands', async () => {
  const os = await import('node:os')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uir-main-test-'))
  fs.mkdirSync(path.join(tmpDir, 'resources'), { recursive: true })
  const prevAppDir = process.env.ORCA_APP_DIR
  process.env.ORCA_APP_DIR = tmpDir
  try {
    const mod = await import('../main.mjs')
    let eventDisposed = 0
    let cmdDisposed = 0
    const mockOrca = {
      events: {
        on: () => ({ dispose() { eventDisposed++ } }),
      },
      commands: {
        register: () => ({ dispose() { cmdDisposed++ } }),
      },
    }
    await mod.default(mockOrca)
    assert.equal(eventDisposed, 0)
    assert.equal(cmdDisposed, 0)
    await mod.default(mockOrca)
    assert.equal(eventDisposed, 1)
    assert.equal(cmdDisposed, 1)
    mod.deactivate()
    assert.equal(eventDisposed, 2)
    assert.equal(cmdDisposed, 2)
  } finally {
    if (prevAppDir === undefined) delete process.env.ORCA_APP_DIR
    else process.env.ORCA_APP_DIR = prevAppDir
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('regression: onChatChange does not emit a spurious callback when chat state is unchanged, and re-registering a slot unmounts the previous host', () => {
  const { doc, runtime, triggerMutation, unmount } = createMiniDom()
  const root = doc.createElement('div')
  root.setAttribute('data-native-chat-root', 'true')
  root.setAttribute('data-session-id', 's-dup')
  root.setAttribute('data-pane-key', 'pane-1')
  root.setAttribute('data-native-chat-working', 'false')
  const card = doc.createElement('div')
  card.classList.add('native-chat-composer-card')
  const taWrap = doc.createElement('div')
  const ta = doc.createElement('textarea'); ta.setAttribute('data-native-chat-prompt-editor', 'true')
  taWrap.appendChild(ta)
  const toolbar = doc.createElement('div')
  toolbar.appendChild(doc.createElement('button'))
  toolbar.appendChild(doc.createElement('button'))
  card.appendChild(taWrap)
  card.appendChild(toolbar)
  root.appendChild(card)
  doc.body.appendChild(root)

  const seen = []
  runtime.orca.onChatChange((snap) => seen.push(snap))
  triggerMutation([{ target: root, addedNodes: [], removedNodes: [] }])
  assert.equal(seen.length, 0, 'unchanged paneKey must not trigger spurious initial callback')

  root.setAttribute('data-pane-key', 'pane-2')
  triggerMutation([{ target: root, addedNodes: [], removedNodes: [] }])
  assert.equal(seen.length, 1)
  assert.equal(seen[0].paneKey, 'pane-2')

  let oldUnmounted = 0
  let newRendered = 0
  runtime.slots.composerLeft({
    id: 're-reg',
    render: () => { const el = doc.createElement('span'); el.textContent = 'old'; return el },
    unmount: () => { oldUnmounted++ },
  })
  runtime.slots.refresh()
  assert.equal(root.querySelector('[data-uir-slot-id="re-reg"]').textContent, 'old')

  runtime.slots.composerLeft({
    id: 're-reg',
    render: () => { newRendered++; const el = doc.createElement('span'); el.textContent = 'new'; return el },
  })
  runtime.slots.refresh()
  assert.equal(oldUnmounted, 1)
  assert.equal(newRendered, 1)
  assert.equal(root.querySelectorAll('[data-uir-slot-id="re-reg"]').length, 1)
  assert.equal(root.querySelector('[data-uir-slot-id="re-reg"]').textContent, 'new')
  unmount()
})

test('first successful settings read after an outage notifies existing watchers once', async () => {
  const { runtime, sandbox, unmount } = createMiniDom()
  const events = []
  sandbox.window.api = { plugins: { getSettings: async () => { throw Error('offline') } } }
  runtime.settings.watch('demo', v => events.push(v))
  assert.equal(await runtime.settings.get('demo'), null)
  sandbox.window.api.plugins.getSettings = async () => ({ values: { replacePiIcon: false } })
  await runtime.settings.get('demo')
  await runtime.settings.get('demo')
  assert.deepEqual(events, [{ replacePiIcon: false }])
  unmount()
})

test('regression: out-of-order fetchPluginSettings responses never roll back cache or watchers', async () => {
  const { runtime, sandbox, unmount } = createMiniDom()
  const resolvers = []
  sandbox.window.api = {
    plugins: {
      getSettings: () => new Promise((resolve) => { resolvers.push(resolve) }),
    },
  }

  const watcherEvents = []
  runtime.settings.watch('demo.plugin', (next, prev) => watcherEvents.push({ next, prev }))
  // First request was started by watch(); start a second request before the first resolves.
  const p1 = runtime.settings.get('demo.plugin')
  const p2 = runtime.settings.get('demo.plugin')
  assert.equal(resolvers.length, 3)

  // Resolve newest (#3) first with 'newest', then older (#2) with 'stale', then (#1) with 'oldest'
  resolvers[2]({ values: { mode: 'newest' } })
  assert.deepEqual(await p2, { mode: 'newest' })

  resolvers[1]({ values: { mode: 'stale' } })
  assert.deepEqual(await p1, { mode: 'newest' })

  resolvers[0]({ values: { mode: 'oldest' } })
  await Promise.resolve()
  await Promise.resolve()

  assert.equal(watcherEvents.length, 0, 'older out-of-order responses must not fire watcher rollbacks')

  // A subsequent real change (#4) must diff against 'newest', not 'oldest'
  const p4 = runtime.settings.get('demo.plugin')
  resolvers[3]({ values: { mode: 'updated' } })
  assert.deepEqual(await p4, { mode: 'updated' })
  assert.deepEqual(watcherEvents, [{ next: { mode: 'updated' }, prev: { mode: 'newest' } }])

  unmount()
})

test('regression: openPopoverMenu guards missing trigger and ignores unknown raw HTML icon', () => {
  const { doc, runtime, unmount } = createMiniDom()
  assert.doesNotThrow(() => runtime.ui.openPopoverMenu({ items: [{ label: 'noop' }] }))
  assert.equal(doc.querySelector('.uir-menu'), null)

  const trigger = doc.createElement('button')
  doc.body.appendChild(trigger)
  runtime.ui.openPopoverMenu({
    trigger,
    items: [
      { icon: '<img src=x onerror=alert(1)>', label: 'Safe' },
      { icon: 'toString', label: 'Proto' },
    ],
  })
  const items = doc.querySelectorAll('.uir-menu-item')
  assert.equal(items.length, 2)
  assert.ok(!items[0].textContent.includes('<img'))
  assert.ok(!items[1].textContent.includes('function toString'))
  unmount()
})

test('regression: repeated mount() cleans up previous listeners and timers without leaking', () => {
  const { doc, remount, unmount } = createMiniDom()
  const before = doc._listeners.get('pointerdown')?.size || 0
  remount()
  const after = doc._listeners.get('pointerdown')?.size || 0
  assert.equal(after, before, 'double mount must not accumulate duplicate document listeners')
  unmount()
  assert.equal(doc._listeners.get('pointerdown')?.size || 0, 0)
})

