// UI Runtime v1.5.0 — shared Orca adapters, named UI slots, native-look primitives, layered styles & utilities
(() => {
  if (!window.UIModuleLoader?.register) return

  const RUNTIME_VERSION = '1.5.0'
  const LAYER_ORDER = { runtime: 0, theme: 20, feature: 50, override: 80 }

  const ICONS = {
    Hand: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
    FilePenLine: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 5-2.414-2.414A2 2 0 0 0 14.172 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2"/><path d="M21.378 12.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/><path d="M8 18h1"/></svg>',
    ShieldCheck: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>',
    ShieldAlert: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
    Check: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    ChevronDown: '<svg class="uir-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    Pencil: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/></svg>',
    RefreshCw: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    Sparkles: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
    Settings: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    X: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    Info: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    AlertTriangle: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    Plus: '<svg class="uir-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
  }

  const escapeAttr = (v) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
    ? CSS.escape(String(v))
    : String(v).replace(/["\\]/g, (ch) => '\\' + ch)

  const escapeHtml = (v) => String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

  function fiberPropsOf(el) {
    if (!el || typeof el !== 'object') return null
    for (const k of Object.keys(el)) {
      if (k.startsWith('__reactProps$')) return el[k]
    }
    for (const k of Object.keys(el)) {
      if (k.startsWith('__reactFiber$')) return el[k]?.memoizedProps || null
    }
    return null
  }

  function findReactFiber(el) {
    if (!el || typeof el !== 'object') return null
    for (const k of Object.keys(el)) {
      if (k.startsWith('__reactFiber$')) return el[k]
    }
    return null
  }

  function findReactProps(el, predicate = null, { maxDepth = 40 } = {}) {
    if (!el || typeof el !== 'object') return null
    const direct = fiberPropsOf(el)
    if (direct && (!predicate || predicate(direct, null))) return direct
    let fiber = findReactFiber(el)
    let steps = 0
    while (fiber && steps++ < maxDepth) {
      const props = fiber.memoizedProps
      if (props && (!predicate || predicate(props, fiber))) return props
      fiber = fiber.return
    }
    return null
  }

  let cleanupFns = []

  window.UIModuleLoader.register({
    id: 'ui-runtime',
    mount() {
      cleanupFns = []
      const domListeners = new Set()
      const chatListeners = new Set()
      const slotEntries = new Map()
      const mountedSlotHosts = new Map()
      const injectedStyles = new Map()
      const toastsByKey = new Map()
      const activeToasts = new Set()
      const openDialogs = new Set()
      const settingsCache = new Map()
      const settingsWatchers = new Map()

      let openPopover = null
      let mounted = true
      let rafScheduled = false
      let rafId = null
      let rafTimerId = null
      let lastChatSig = null
      let lastChatSnapshot = null
      let cachedStore = null

      function getStore() {
        if (cachedStore && typeof cachedStore.getState === 'function') return cachedStore
        const roots = [
          document.querySelector('[data-native-chat-root]'),
          document.getElementById('root'),
          document.body?.firstElementChild,
        ].filter(Boolean)
        for (const el of roots) {
          let fiber = findReactFiber(el)
          let steps = 0
          while (fiber && steps++ < 120) {
            const candidates = [fiber.memoizedProps?.store, fiber.stateNode?.store]
            let hook = fiber.memoizedState
            let hSteps = 0
            while (hook && hSteps++ < 12) {
              if (hook.memoizedState && typeof hook.memoizedState === 'object') {
                candidates.push(hook.memoizedState, hook.memoizedState.current)
              }
              hook = hook.next
            }
            for (const c of candidates) {
              if (c && typeof c.getState === 'function' && typeof c.subscribe === 'function') {
                cachedStore = c
                return cachedStore
              }
            }
            fiber = fiber.return
          }
        }
        return null
      }

      function findComposerToolbar(root) {
        const textarea = root.querySelector('[data-native-chat-prompt-editor], textarea, [contenteditable="true"]')
        if (!textarea) return null
        let container = textarea.parentElement
        for (let depth = 0; depth < 6 && container && container !== root; depth++) {
          if (container.querySelectorAll('button').length >= 2) {
            for (const row of container.querySelectorAll('div')) {
              if (row.contains(textarea) || row.querySelectorAll('button').length < 2) continue
              const disp = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(row).display : 'flex'
              if (disp === 'flex' || disp === 'inline-flex') return row
            }
          }
          container = container.parentElement
        }
        return null
      }

      function hasNativePermissionButton(toolbar) {
        if (!toolbar) return false
        for (const btn of toolbar.querySelectorAll('button')) {
          if (btn.closest('[data-uir-slot-id]')) continue
          const label = (btn.getAttribute('aria-label') || '') + ' ' + (btn.textContent || '')
          if (/Permissions|権限|承認を求める|編集を許可|代わりに承認|フルアクセス|Ask for approval|Accept edits|Approve for me|Full access/i.test(label)) {
            return true
          }
        }
        return false
      }

      function extractChatMeta(root) {
        if (!root) return null
        const composerScope = root.querySelector?.('[data-native-chat-composer-scope]') || null
        const promptEditor = root.querySelector?.('[data-native-chat-prompt-editor]') || null
        const hasSessionProps = (p) => Boolean(p && (p.sessionId || p.session?.sessionId || p.session?.id || p.paneKey))
        const hasModelProps = (p) => Boolean(p && (p.model || p.selectedModel || p.agent || p.activeAgent || p.provider))
        const sessionProps =
          findReactProps(root, hasSessionProps) ||
          (composerScope && findReactProps(composerScope, hasSessionProps)) ||
          (promptEditor && findReactProps(promptEditor, hasSessionProps)) ||
          fiberPropsOf(root) || {}
        const modelProps = hasModelProps(sessionProps)
          ? sessionProps
          : (findReactProps(root, hasModelProps) ||
             (composerScope && findReactProps(composerScope, hasModelProps)) ||
             (promptEditor && findReactProps(promptEditor, hasModelProps)) ||
             {})
        const sessionObj = sessionProps.session && typeof sessionProps.session === 'object' ? sessionProps.session : {}
        const scopeId = composerScope?.dataset?.nativeChatComposerScope || null
        const ds = root.dataset || {}
        const toolbar = findComposerToolbar(root)
        const sessionId = ds.nativeChatSessionId || ds.sessionId || sessionProps.sessionId || sessionObj.sessionId || sessionObj.id || scopeId || null
        const paneKey = ds.nativeChatPaneKey || ds.paneKey || sessionProps.paneKey || null
        const agent = ds.nativeChatAgent || ds.agent || modelProps.agent || modelProps.activeAgent || sessionObj.agent || modelProps.provider || null
        const provider = ds.nativeChatProvider || ds.provider || modelProps.provider || sessionObj.provider || agent || null
        const model = ds.nativeChatModel || ds.model || modelProps.model || modelProps.selectedModel || sessionObj.model || null
        const worktreeId = ds.worktreeId || sessionProps.worktreeId || modelProps.worktreeId || sessionObj.worktreeId || null
        const isWorking = root.getAttribute('data-native-chat-working') === 'true'
        return {
          rootEl: root,
          root,
          toolbar,
          sessionId,
          paneKey,
          agent,
          provider,
          model,
          worktreeId,
          isWorking,
          hasNativePermission: hasNativePermissionButton(toolbar),
          toolbarText: toolbar?.textContent || '',
        }
      }

      function createFrameCache() {
        let chatRoots = null
        const chatMetaByRoot = new Map()
        const targetsBySlot = new Map()
        let composers = null
        return {
          getChatRoots() {
            if (!chatRoots) chatRoots = [...document.querySelectorAll('[data-native-chat-root]')]
            return chatRoots
          },
          getChatMeta(root) {
            if (!root) return null
            if (chatMetaByRoot.has(root)) return chatMetaByRoot.get(root)
            const meta = extractChatMeta(root)
            chatMetaByRoot.set(root, meta)
            return meta
          },
          getComposers() {
            if (!composers) {
              composers = []
              for (const root of this.getChatRoots()) {
                const meta = this.getChatMeta(root)
                if (meta && meta.toolbar) composers.push(meta)
              }
            }
            return composers
          },
          targetsBySlot,
        }
      }

      function getActiveChat(frameCache = null) {
        const roots = frameCache ? frameCache.getChatRoots() : [...document.querySelectorAll('[data-native-chat-root]')]
        if (roots.length === 0) return null
        const visible = roots.find((r) => r.offsetParent !== null) || roots[0]
        return frameCache ? frameCache.getChatMeta(visible) : extractChatMeta(visible)
      }

      function getComposers(frameCache = null) {
        if (frameCache) return frameCache.getComposers()
        const list = []
        for (const root of document.querySelectorAll('[data-native-chat-root]')) {
          const meta = extractChatMeta(root)
          if (meta && meta.toolbar) list.push(meta)
        }
        return list
      }

      function notifyChatChangeIfNeeded(frameCache = null) {
        if (chatListeners.size === 0) return
        const snap = getActiveChat(frameCache)
        const sig = snap
          ? [snap.sessionId || '', snap.paneKey || '', snap.agent || '', snap.provider || '', snap.model || '', snap.isWorking ? '1' : '0', snap.worktreeId || '', snap.hasNativePermission ? '1' : '0'].join('|')
          : 'none'
        if (sig === lastChatSig) return
        const prev = lastChatSnapshot
        lastChatSig = sig
        lastChatSnapshot = snap
        for (const fn of chatListeners) {
          try { fn(snap, prev) } catch (e) { console.error('[UIRuntime] onChatChange error:', e) }
        }
      }

      function insertOrdered(container, host, priority, id, anchorFn) {
        host.dataset.uirPriority = String(priority)
        const siblings = [...container.querySelectorAll(':scope > [data-uir-slot-id]')]
        const before = siblings.find((el) => {
          const p = Number(el.dataset.uirPriority ?? 50)
          if (p !== priority) return p > priority
          return String(el.dataset.uirSlotId || '').localeCompare(id) > 0
        })
        if (before) {
          container.insertBefore(host, before)
        } else if (typeof anchorFn === 'function') {
          anchorFn(container, host)
        } else {
          container.appendChild(host)
        }
      }

      function resolveSlotTargets(slotName, frameCache = null) {
        if (frameCache?.targetsBySlot.has(slotName)) {
          return frameCache.targetsBySlot.get(slotName)
        }
        const cacheAndReturn = (out) => {
          if (frameCache) frameCache.targetsBySlot.set(slotName, out)
          return out
        }

        if (slotName === 'statusBar') {
          const bar = document.querySelector('[data-orca-status-bar]')
          if (!bar) return cacheAndReturn([])
          const anchor = [...bar.querySelectorAll('[data-usage-trigger]')]
            .find(el => !el.closest('[data-uir-slot-id]'))
          const container = anchor?.parentElement || bar
          return cacheAndReturn([{
            scope: bar,
            ctx: { bar, anchor },
            mount(host, entry) {
              const peers = [...container.children].filter(el => el !== host && el.dataset.uirSlot === 'statusBar')
              const prev = peers.filter(el => Number(el.dataset.uirPriority) < entry.priority ||
                (Number(el.dataset.uirPriority) === entry.priority && el.dataset.uirSlotId.localeCompare(entry.id) < 0)).at(-1)
              host.dataset.uirPriority = String(entry.priority)
              const after = prev || anchor
              if (after) {
                if (after.nextElementSibling !== host) after.after(host)
              } else if (peers.length && host.nextElementSibling !== peers[0]) {
                container.insertBefore(host, peers[0])
              } else if (host.parentElement !== container) container.appendChild(host)
            },
          }])
        }

        if (slotName === 'composer.left' || slotName === 'composer.right') {
          return cacheAndReturn(getComposers(frameCache).map((comp) => ({
            scope: comp.root,
            ctx: comp,
            mount(host, entry) {
              if (slotName === 'composer.left') {
                const permSlot = comp.root.querySelector('.native-chat-composer-card [data-composer-control="permissions"]')
                if (permSlot && permSlot.querySelectorAll(':scope > :not([data-uir-slot-id])').length === 0) {
                  insertOrdered(permSlot, host, entry.priority, entry.id)
                  return
                }
                const attachSlot = comp.root.querySelector('.native-chat-composer-card [data-composer-control="attach"]')
                if (attachSlot && attachSlot.parentElement) {
                  insertOrdered(attachSlot.parentElement, host, entry.priority, entry.id, (_c, h) => attachSlot.insertAdjacentElement('afterend', h))
                  return
                }
                const firstBtn = comp.toolbar.querySelector('button:not([data-uir-slot-id] button)')
                if (firstBtn && firstBtn.parentElement) {
                  insertOrdered(firstBtn.parentElement, host, entry.priority, entry.id, (_c, h) => firstBtn.insertAdjacentElement('afterend', h))
                } else {
                  insertOrdered(comp.toolbar, host, entry.priority, entry.id, (c, h) => c.prepend(h))
                }
              } else {
                const sendBtn = comp.toolbar.querySelector('button[type="submit"], button[aria-label*="Send"], button[aria-label*="送信"]')
                insertOrdered(comp.toolbar, host, entry.priority, entry.id, (c, h) => {
                  if (sendBtn && sendBtn.parentElement === c) c.insertBefore(h, sendBtn)
                  else c.appendChild(h)
                })
              }
            },
          })))
        }

        if (slotName === 'composer.overlay') {
          const out = []
          const roots = frameCache ? frameCache.getChatRoots() : document.querySelectorAll('[data-native-chat-root]')
          for (const root of roots) {
            const textarea = root.querySelector('[data-native-chat-prompt-editor], textarea, [contenteditable="true"]')
            const wrapper = textarea?.parentElement
            if (!wrapper) continue
            const meta = frameCache ? frameCache.getChatMeta(root) : extractChatMeta(root)
            out.push({
              scope: wrapper,
              ctx: { ...meta, textarea, wrapper },
              mount(host, entry) {
                host.classList.add('uir-slot-overlay')
                insertOrdered(wrapper, host, entry.priority, entry.id)
              },
            })
          }
          return cacheAndReturn(out)
        }

        if (slotName === 'message.actions') {
          const out = []
          const seen = new Set()
          const candidates = [
            ...document.querySelectorAll('[data-native-chat-reply-actions]'),
            ...[...document.querySelectorAll('button')].filter((b) => b.querySelector('svg.lucide-copy')).map((b) => b.parentElement),
          ].filter(Boolean)
          for (const bar of candidates) {
            if (seen.has(bar)) continue
            seen.add(bar)
            const msgEl = bar.closest('[data-native-chat-message-id], [data-message-id], [data-role], article') || bar.parentElement
            out.push({
              scope: bar,
              ctx: { actionBar: bar, messageEl: msgEl },
              mount(host, entry) {
                insertOrdered(bar, host, entry.priority, entry.id)
              },
            })
          }
          return cacheAndReturn(out)
        }

        if (slotName === 'sidebar.top') {
          const out = []
          const listEl = document.querySelector('[data-compact-agent-list]')
          const sidebar = document.querySelector('[data-sidebar], aside') || listEl?.parentElement
          if (sidebar) {
            out.push({
              scope: sidebar,
              ctx: { sidebarEl: sidebar },
              mount(host, entry) {
                host.classList.add('uir-slot-block')
                insertOrdered(sidebar, host, entry.priority, entry.id, (c, h) => c.prepend(h))
              },
            })
          }
          return cacheAndReturn(out)
        }

        if (slotName === 'sidebar.list') {
          const out = []
          const lists = document.querySelectorAll('[data-compact-agent-list]')
          for (const listEl of lists) {
            out.push({
              scope: listEl,
              ctx: { listEl },
              mount(host, entry) {
                host.classList.add('uir-slot-block')
                insertOrdered(listEl, host, entry.priority, entry.id)
              },
            })
          }
          return cacheAndReturn(out)
        }

        if (slotName === 'settings.pluginPage') {
          const out = []
          const shell = document.querySelector('.settings-view-shell')
          if (shell) {
            const container = shell.querySelector('[data-plugin-settings], [data-stacked]')?.parentElement || shell
            const headingText = (shell.querySelector('h1, h2, h3')?.textContent || '').trim()
            const pluginIdAttr = shell.getAttribute('data-plugin-id') || shell.querySelector('[data-plugin-id]')?.getAttribute('data-plugin-id') || null
            out.push({
              scope: container,
              ctx: { shellEl: shell, containerEl: container, headingText, pluginId: pluginIdAttr },
              mount(host, entry) {
                host.classList.add('uir-slot-block')
                insertOrdered(container, host, entry.priority, entry.id)
              },
            })
          }
          return cacheAndReturn(out)
        }

        return cacheAndReturn([])
      }

      function unmountSlotEntry(entryId) {
        const entry = slotEntries.get(entryId)
        const hosts = mountedSlotHosts.get(entryId)
        if (hosts) {
          for (const rec of hosts) {
            try { entry?.unmount?.(rec.node, rec.ctx) } catch {}
            try { rec.host.remove() } catch {}
          }
          hosts.clear()
          mountedSlotHosts.delete(entryId)
        }
        for (const el of document.querySelectorAll(`[data-uir-slot-id="${escapeAttr(entryId)}"]`)) {
          try { el.remove() } catch {}
        }
      }

      cleanupFns.push(() => {
        for (const id of [...slotEntries.keys()]) unmountSlotEntry(id)
        slotEntries.clear()
        mountedSlotHosts.clear()
      })

      function syncSlots(frameCache = createFrameCache()) {
        const entries = [...slotEntries.values()].sort((a, b) => (a.priority - b.priority) || a.id.localeCompare(b.id))
        for (const entry of entries) {
          const targets = resolveSlotTargets(entry.slot, frameCache)
          let hosts = mountedSlotHosts.get(entry.id)
          if (!hosts) { hosts = new Set(); mountedSlotHosts.set(entry.id, hosts) }

          for (const rec of [...hosts]) {
            if (!rec.host.isConnected) {
              try { entry.unmount?.(rec.node, rec.ctx) } catch {}
              hosts.delete(rec)
            }
          }

          for (const target of targets) {
            const existing = target.scope.querySelector(`[data-uir-slot-id="${escapeAttr(entry.id)}"]`)
            const ok = !entry.match || Boolean(entry.match(target.ctx))
            if (!ok) {
              if (existing) {
                for (const rec of [...hosts]) {
                  if (rec.host === existing) {
                    try { entry.unmount?.(rec.node, rec.ctx) } catch {}
                    hosts.delete(rec)
                  }
                }
                existing.remove()
              }
              continue
            }
            if (existing) {
              if (entry.slot === 'statusBar') target.mount(existing, entry)
              continue
            }
            let node = null
            try { node = entry.render(target.ctx) } catch (e) { console.error(`[UIRuntime] slot render failed (${entry.id}):`, e); continue }
            if (!node) continue
            const host = document.createElement('div')
            host.className = 'uir-slot-item'
            host.dataset.uirSlotId = entry.id
            host.dataset.uirSlot = entry.slot
            host.appendChild(node)
            target.mount(host, entry)
            hosts.add({ host, node, ctx: target.ctx })
          }
        }
      }

      // Coalesce matching listeners, not mutation records or detached subtrees.
      const pendingDom = new Set()
      function scheduleDomTick(records) {
        for (const listener of domListeners) {
          if (pendingDom.has(listener)) continue
          const { selector, ignore } = listener
          if (!records || (!selector && !ignore) || records.some(record => {
            const target = record.target.nodeType === 1 ? record.target : record.target.parentElement
            if (ignore && target?.closest(ignore)) return false
            if (!selector || target?.closest(selector)) return true
            const relevant = node => node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))
            return [...record.addedNodes, ...record.removedNodes].some(relevant)
          })) pendingDom.add(listener)
        }
        if (!mounted || rafScheduled) return
        if (records && !pendingDom.size && !slotEntries.size && !chatListeners.size && !settingsWatchers.size && !refreshListeners.size) return
        rafScheduled = true
        const run = () => {
          rafScheduled = false
          rafId = null
          rafTimerId = null
          if (!mounted) return
          const frameCache = createFrameCache()
          syncSlots(frameCache)
          notifyChatChangeIfNeeded(frameCache)
          syncSettingsPoller()
          const batch = [...pendingDom]
          pendingDom.clear()
          for (const listener of batch) {
            if (!domListeners.has(listener)) continue
            try { listener.fn() } catch (e) { console.error('[UIRuntime] dom listener error:', e) }
          }
        }
        if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(run)
        else rafTimerId = setTimeout(run, 0)
      }

      const observer = new MutationObserver(scheduleDomTick)
      if (document.body) {
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-native-chat-working', 'data-native-chat-session-id', 'data-native-chat-model', 'data-native-chat-agent', 'data-native-chat-provider', 'data-agent-icon', 'alt', 'aria-label'],
        })
      }
      cleanupFns.push(() => {
        mounted = false
        if (rafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId)
        if (rafTimerId !== null) clearTimeout(rafTimerId)
        rafId = null
        rafTimerId = null
        rafScheduled = false
        observer.disconnect()
        pendingDom.clear()
        domListeners.clear()
        chatListeners.clear()
      })

      function closePopover(restore = false) {
        if (!openPopover) return
        const { menu, trigger, onClose, context, exit } = openPopover
        openPopover = null
        if (exit) {
          menu.inert = true
          try {
            const animation = exit(menu)
            if (animation) animation.finished.then(() => menu.remove(), () => menu.remove())
            else menu.remove()
          } catch { menu.remove() }
        } else menu.remove()
        if (!context) trigger.setAttribute('aria-expanded', 'false')
        onClose?.()
        if (restore && trigger?.isConnected) {
          if (context && trigger.tabIndex < 0 && !trigger.hasAttribute('tabindex')) trigger.tabIndex = -1
          trigger.focus?.({ preventScroll: true })
        }
      }

      const onPointerDown = (ev) => {
        if (!openPopover) return
        const { menu, trigger, context } = openPopover
        if (menu.contains(ev.target)) return
        if ((!context || trigger?.tagName === 'BUTTON') && trigger?.contains(ev.target)) return
        closePopover()
      }
      const onKeyDown = (ev) => {
        if (!openPopover) return
        const { context, menu } = openPopover
        if (ev.key === 'Escape' || (context && ev.key === 'Tab')) {
          if (context) { ev.preventDefault(); ev.stopPropagation() }
          closePopover(true)
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
          if (context && !menu.contains(ev.target)) return
          if (context) ev.stopPropagation()
          const items = [...menu.querySelectorAll(context ? '[role="menuitem"]' : '.uir-menu-item')].filter(item => !item.disabled)
          if (items.length === 0) return
          ev.preventDefault()
          const cur = items.indexOf(document.activeElement)
          let next = 0
          if (ev.key === 'ArrowDown') next = (cur + 1) % items.length
          else if (ev.key === 'ArrowUp') next = cur < 0 ? items.length - 1 : (cur - 1 + items.length) % items.length
          else if (ev.key === 'End') next = items.length - 1
          items[next].focus?.()
        }
      }
      const onBlur = () => { if (openPopover?.context) closePopover() }
      window.addEventListener?.('blur', onBlur)
      cleanupFns.push(() => window.removeEventListener?.('blur', onBlur))
      const onResize = () => openPopover?.reposition()
      window.addEventListener?.('resize', onResize)
      document.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('keydown', onKeyDown, true)
      cleanupFns.push(() => {
        closePopover()
        window.removeEventListener?.('resize', onResize)
        document.removeEventListener('pointerdown', onPointerDown, true)
        document.removeEventListener('keydown', onKeyDown, true)
      })

      function openContextMenu({ x, y, groups, menu = document.createElement('div'),
        trigger = document.activeElement, separatorClass = 'uir-menu-separator', onClose, exit }) {
        closePopover()
        menu.classList.add('uir-menu', 'uir-context')
        menu.setAttribute('role', 'menu')
        for (const group of groups) {
          if (!group.length) continue
          if (menu.childElementCount) {
            const sep = document.createElement('div')
            sep.className = separatorClass
            sep.setAttribute('role', 'separator')
            menu.appendChild(sep)
          }
          for (const item of group) {
            if (item.nodeType === 1) { menu.appendChild(item); continue }
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'uir-menu-item' + (item.danger ? ' uir-danger' : '')
            button.setAttribute('role', 'menuitem')
            button.textContent = item.label
            button.disabled = Boolean(item.disabled)
            button.addEventListener('click', () => { close(true); item.onSelect?.() })
            menu.appendChild(button)
          }
        }
        if (!menu.childElementCount) return null
        const close = restore => { if (openPopover?.menu === menu) closePopover(restore) }
        const reposition = () => {
          menu.style.left = Math.max(4, Math.min(x, window.innerWidth - menu.offsetWidth - 4)) + 'px'
          menu.style.top = Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4)) + 'px'
        }
        document.body.appendChild(menu)
        openPopover = { menu, trigger, context: true, onClose, exit, reposition }
        reposition()
        menu.querySelector('button:not(:disabled)')?.focus()
        return { el: menu, close, reposition }
      }

      function openPopoverMenu({ trigger, ariaLabel = 'Menu', items = [], note = '', side = 'top', align = 'start', onClose }) {
        if (openPopover?.trigger === trigger) { closePopover(); return }
        closePopover()
        const menu = document.createElement('div')
        menu.className = 'uir-menu'
        menu.setAttribute('role', 'menu')
        menu.setAttribute('aria-label', ariaLabel)

        for (const item of items) {
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.className = 'uir-menu-item'
          btn.setAttribute('role', item.checked !== undefined ? 'menuitemradio' : 'menuitem')
          if (item.checked !== undefined) btn.setAttribute('aria-checked', item.checked ? 'true' : 'false')
          if (item.disabled) btn.disabled = true
          btn.innerHTML =
            `<span class="uir-menu-check">${item.checked ? ICONS.Check : ''}</span>` +
            `<div class="uir-menu-body">` +
            `<span class="uir-menu-title${item.warning ? ' uir-warning text-status-warning' : ''}">${item.icon ? ICONS[item.icon] || item.icon : ''}<span>${escapeHtml(item.label)}</span></span>` +
            (item.description ? `<div class="uir-menu-desc">${escapeHtml(item.description)}</div>` : '') +
            `</div>`
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation()
            if (item.disabled) return
            closePopover()
            item.onSelect?.()
          })
          menu.appendChild(btn)
        }
        if (note) {
          const n = document.createElement('div')
          n.className = 'uir-menu-note'
          n.textContent = note
          menu.appendChild(n)
        }

        document.body.appendChild(menu)
        const reposition = () => positionPopover(menu, trigger, { side, align })
        reposition()
        trigger.setAttribute('aria-haspopup', 'menu')
        trigger.setAttribute('aria-expanded', 'true')
        openPopover = { menu, trigger, onClose, reposition }
      }

      function positionPopover(el, trigger, { side = 'top', align = 'start', sideOffset = 6 } = {}) {
        const tr = trigger.getBoundingClientRect()
        const mr = el.getBoundingClientRect()
        const vw = window.innerWidth || 1280
        const vh = window.innerHeight || 720
        const rawLeft = align === 'end' ? (tr.right - mr.width) : tr.left
        const left = Math.max(8, Math.min(rawLeft, vw - mr.width - 8))
        const above = tr.top - sideOffset - 8
        const below = vh - tr.bottom - sideOffset - 8
        const useTop = side === 'bottom'
          ? below < mr.height && above > below
          : above >= mr.height || above > below
        const rawTop = useTop ? tr.top - mr.height - sideOffset : tr.bottom + sideOffset
        const top = Math.max(8, Math.min(rawTop, vh - mr.height - 8))
        el.style.left = `${left}px`
        el.style.top = `${top}px`
        el.dataset.placement = useTop ? 'top' : 'bottom'
      }

      function openPopoverPanel({ trigger, ariaLabel = 'Popover', content = null, className = '', variant = 'floating', side = 'top', align = 'start', sideOffset = 8, onClose, exit } = {}) {
        if (!trigger) return null
        if (openPopover?.trigger === trigger) { closePopover(); return null }
        closePopover()
        const panel = document.createElement('div')
        const surface = variant === 'picker' ? 'uir-picker' : variant === 'panel' ? 'uir-panel' : ''
        panel.className = ['uir-popover', surface, className].filter(Boolean).join(' ')
        panel.setAttribute('role', 'dialog')
        panel.setAttribute('aria-label', ariaLabel)
        if (typeof content === 'function') {
          content(panel)
        } else if (content && typeof content === 'object' && 'nodeType' in content) {
          panel.appendChild(content)
        } else if (typeof content === 'string') {
          panel.textContent = content
        }
        document.body.appendChild(panel)
        const reposition = () => {
          if (openPopover?.menu === panel) positionPopover(panel, trigger, { side, align, sideOffset })
        }
        positionPopover(panel, trigger, { side, align, sideOffset })
        trigger.setAttribute('aria-haspopup', 'dialog')
        trigger.setAttribute('aria-expanded', 'true')
        openPopover = { menu: panel, trigger, onClose, reposition, exit }
        return {
          el: panel,
          reposition,
          isOpen: () => openPopover?.menu === panel,
          close: () => { if (openPopover?.menu === panel) closePopover() },
        }
      }

      function createPopoverMenu(opts) {
        const { trigger } = opts
        trigger.setAttribute('aria-haspopup', 'menu')
        trigger.setAttribute('aria-expanded', 'false')
        const handler = (ev) => {
          ev.stopPropagation()
          const resolved = typeof opts.getOptions === 'function' ? { ...opts, ...opts.getOptions() } : opts
          openPopoverMenu(resolved)
        }
        trigger.addEventListener('click', handler)
        return () => {
          trigger.removeEventListener('click', handler)
          if (openPopover?.trigger === trigger) closePopover()
        }
      }

      const exitAnimation = (el, variable = '--uir-dur-quick') => {
        if (!el.isConnected || !el.animate) return null
        const style = getComputedStyle(el)
        const duration = parseFloat(style.getPropertyValue(variable))
        return duration > 0 ? el.animate([{ opacity: style.opacity }, { opacity: 0 }],
          { duration, easing: 'ease-out', fill: 'forwards' }) : null
      }
      const dismiss = (el, after, variable) => {
        el.inert = true
        const remove = () => { el.remove(); after?.() }
        const animation = exitAnimation(el, variable)
        if (animation) animation.finished.then(remove, remove)
        else remove()
      }

      function isJa(preferred) {
        const lang = preferred || getStore()?.getState()?.settings?.uiLanguage || document.documentElement?.lang
        const code = String(lang || '').trim().toLowerCase()
        if (code && !['auto','default','system'].includes(code)) return /(?:^|[/:_-])ja(?:[-_]|$)/.test(code)
        return /^ja/i.test(document.documentElement?.lang || navigator.language || 'ja')
      }

      function showToast({ key = '', title = '', body = '', kind = 'info', autoCloseMs = 4000, action = null, actions = null,
        classPrefix = 'uir', compact = false, closeLabel = '', exitVariable, dedupe = false }) {
        if (key && classPrefix !== 'uir') key = classPrefix + ':' + key
        const cls = classPrefix + '-toast'
        if (dedupe && key && toastsByKey.has(key)) return
        let stack = document.querySelector('.' + cls + 's')
        if (!stack) {
          stack = document.createElement('div')
          stack.className = cls + 's'
          document.body.appendChild(stack)
        }
        let rec = null
        const removeEl = (el) => {
          if (rec) {
            clearTimeout(rec.timer)
            activeToasts.delete(rec)
          }
          if (key && toastsByKey.get(key)?.el === el) toastsByKey.delete(key)
          const done = () => { if (!stack.firstElementChild) stack.remove() }
          if (exitVariable) dismiss(el, done, exitVariable)
          else { el.remove(); done() }
        }

        let el = null
        if (key && toastsByKey.has(key)) {
          const prev = toastsByKey.get(key)
          clearTimeout(prev.timer)
          activeToasts.delete(prev)
          el = document.createElement("div")
          prev.el.remove()
          stack.appendChild(el)
        } else {
          el = document.createElement('div')
          stack.appendChild(el)
        }

        el.className = cls + ' ' + cls + '-' + kind + (compact ? ' ' + cls + '-compact' : '')
        el.setAttribute('role', kind === 'error' ? 'alert' : 'status')
        if (key) el.dataset.uirToastKey = key

        const t = document.createElement('div')
        t.className = cls + '-title'
        t.textContent = title
        el.appendChild(t)

        if (body) {
          const b = document.createElement('div')
          b.className = cls + '-body'
          b.textContent = body
          el.appendChild(b)
        }

        const actionList = []
        if (action && action.label) actionList.push(action)
        if (Array.isArray(actions)) {
          for (const a of actions) {
            if (a && a.label) actionList.push(a)
          }
        }
        if (closeLabel && (!compact || actionList.length)) actionList.unshift({ label: closeLabel })
        if (actionList.length > 0) {
          const wrap = actionList.length > 1 || closeLabel ? document.createElement('div') : el
          if (wrap !== el) {
            wrap.className = cls + '-actions'
            el.appendChild(wrap)
          }
          for (const item of actionList) {
            const actBtn = document.createElement('button')
            actBtn.type = 'button'
            actBtn.className = cls + '-action'
            actBtn.textContent = item.label
            if (item.primary) actBtn.dataset.primary = ''
            actBtn.addEventListener('click', async () => {
              actBtn.disabled = true
              clearTimeout(timer)
              try {
                const result = item.onClick?.()
                if (result?.then) await result
                removeEl(el)
              } catch { actBtn.disabled = false }
            })
            wrap.appendChild(actBtn)
          }
        }

        let timer = null
        rec = { el, stack, timer: null, key }
        if (autoCloseMs > 0) timer = setTimeout(() => removeEl(el), autoCloseMs)
        rec.timer = timer
        activeToasts.add(rec)
        if (key) toastsByKey.set(key, rec)
        return { close: () => { clearTimeout(timer); removeEl(el) } }
      }
      cleanupFns.push(() => {
        for (const rec of [...activeToasts]) {
          clearTimeout(rec.timer)
          try { rec.el.remove() } catch {}
          try { if (!rec.stack.firstElementChild) rec.stack.remove() } catch {}
        }
        activeToasts.clear()
        toastsByKey.clear()
      })

      function injectStyle(id, cssText, { layer = 'feature' } = {}) {
        removeStyle(id)
        const style = document.createElement('style')
        style.dataset.umlStyle = id
        style.dataset.umlLayer = layer
        style.textContent = cssText
        const rank = LAYER_ORDER[layer] ?? 50
        const existing = [...document.head.querySelectorAll('[data-uml-style]')]
        const before = existing.find((el) => (LAYER_ORDER[el.dataset.umlLayer] ?? 50) > rank)
        if (before) document.head.insertBefore(style, before)
        else document.head.appendChild(style)
        injectedStyles.set(id, { el: style, layer })
        return () => removeStyle(id)
      }

      function removeStyle(id) {
        const rec = injectedStyles.get(id)
        if (rec) {
          try { rec.el.remove() } catch {}
          injectedStyles.delete(id)
        }
      }
      cleanupFns.push(() => { for (const id of [...injectedStyles.keys()]) removeStyle(id) })

      async function fetchPluginSettings(pluginKey) {
        const fn = window.api?.plugins?.getSettings
        if (typeof fn !== 'function') return null
        try {
          const res = await fn({ pluginKey })
          if (!mounted) return null
          const val = (res && typeof res === 'object') ? (res.values ?? res.settings ?? res) : res
          const json = JSON.stringify(val ?? null)
          const prev = settingsCache.get(pluginKey)
          settingsCache.set(pluginKey, { value: val, json })
          if (prev && prev.json !== json) {
            const set = settingsWatchers.get(pluginKey)
            if (set) for (const cb of set) { try { cb(val, prev.value) } catch {} }
          }
          return val
        } catch {
          return mounted ? (settingsCache.get(pluginKey)?.value ?? null) : null
        }
      }

      const refreshListeners = new Set()
      function refreshSettings() {
        for (const key of settingsWatchers.keys()) void fetchPluginSettings(key)
        for (const fn of refreshListeners) { try { fn() } catch {} }
      }
      let settingsTimer = null
      function stopSettingsPoller() {
        if (settingsTimer !== null) {
          clearInterval(settingsTimer)
          settingsTimer = null
        }
      }
      function syncSettingsPoller() {
        const active = mounted &&
          (settingsWatchers.size > 0 || refreshListeners.size > 0) &&
          document.visibilityState !== 'hidden' &&
          Boolean(document.querySelector?.('.settings-view-shell'))
        if (!active) {
          stopSettingsPoller()
          return
        }
        if (settingsTimer !== null) return
        settingsTimer = setInterval(() => {
          if ((!settingsWatchers.size && !refreshListeners.size) || document.visibilityState === 'hidden' || !document.querySelector?.('.settings-view-shell')) {
            stopSettingsPoller()
            return
          }
          refreshSettings()
        }, 1200)
      }
      const onFocusRefreshSettings = () => {
        syncSettingsPoller()
        refreshSettings()
      }
      const onVisible = () => {
        syncSettingsPoller()
        if (document.visibilityState === 'visible') refreshSettings()
      }
      document.addEventListener?.('visibilitychange', onVisible)
      cleanupFns.push(() => { document.removeEventListener?.('visibilitychange', onVisible); refreshListeners.clear() })
      window.addEventListener?.('focus', onFocusRefreshSettings)
      cleanupFns.push(() => {
        stopSettingsPoller()
        window.removeEventListener?.('focus', onFocusRefreshSettings)
        settingsWatchers.clear()
        settingsCache.clear()
      })

      function registerSlot(slotName, opts) {
        const entry = {
          slot: slotName,
          id: opts.id,
          priority: Number.isFinite(opts.priority) ? opts.priority : 50,
          match: opts.match,
          render: opts.render,
          unmount: opts.unmount,
        }
        slotEntries.set(entry.id, entry)
        scheduleDomTick()
        return () => {
          unmountSlotEntry(entry.id)
          slotEntries.delete(entry.id)
        }
      }


      // --- Event Bus (lightweight pub-sub across plugins) ---
      const busListeners = new Map()
      const bus = {
        on(event, fn) {
          let set = busListeners.get(event)
          if (!set) { set = new Set(); busListeners.set(event, set) }
          set.add(fn)
          return () => bus.off(event, fn)
        },
        once(event, fn) {
          const off = bus.on(event, (payload) => { off(); fn(payload) })
          return off
        },
        off(event, fn) {
          const set = busListeners.get(event)
          if (!set) return
          set.delete(fn)
          if (set.size === 0) busListeners.delete(event)
        },
        emit(event, payload) {
          const set = busListeners.get(event)
          if (!set) return
          for (const fn of [...set]) {
            try { fn(payload) } catch (e) { console.error(`[UIRuntime] bus listener error (${event}):`, e) }
          }
        },
      }
      cleanupFns.push(() => busListeners.clear())

      // --- Orca DOM & Store Compatibility Health Check ---
      function checkHealth() {
        const checks = {
          nativeChatRoot: document.querySelectorAll('[data-native-chat-root]').length,
          composerCard: document.querySelectorAll('.native-chat-composer-card').length,
          permissionsSlot: document.querySelectorAll('[data-composer-control="permissions"]').length,
          promptEditor: document.querySelectorAll('[data-native-chat-prompt-editor], [data-native-chat-root] textarea').length,
          sidebarList: document.querySelectorAll('[data-compact-agent-list]').length,
          settingsShell: document.querySelectorAll('.settings-view-shell').length,
          storeAvailable: Boolean(getStore()),
        }
        const warnings = []
        if (checks.nativeChatRoot > 0 && checks.promptEditor === 0) warnings.push('promptEditor selector not found inside nativeChatRoot')
        if (checks.nativeChatRoot > 0 && checks.composerCard === 0) warnings.push('composerCard (.native-chat-composer-card) not found')
        return { ok: warnings.length === 0, checks, warnings }
      }

      // --- Modal Dialog Primitives (confirm / prompt) ---
      function openDialog({ title = '', body = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, input = null }) {
        return new Promise((resolve) => {
          closePopover()
          const prevFocus = document.activeElement
          const backdrop = document.createElement('div')
          backdrop.className = 'uir-dialog-backdrop'
          backdrop.setAttribute('role', 'presentation')

          const dialog = document.createElement('div')
          dialog.className = 'uir-dialog'
          dialog.setAttribute('role', danger && !input ? 'alertdialog' : 'dialog')
          dialog.setAttribute('aria-modal', 'true')
          if (title) dialog.setAttribute('aria-label', title)

          if (title) {
            const h = document.createElement('div')
            h.className = 'uir-dialog-title'
            h.textContent = title
            dialog.appendChild(h)
          }
          if (body) {
            const p = document.createElement('div')
            p.className = 'uir-dialog-body'
            p.textContent = body
            dialog.appendChild(p)
          }

          let inputEl = null
          if (input) {
            inputEl = document.createElement('input')
            inputEl.type = 'text'
            inputEl.className = 'uir-input'
            inputEl.value = input.defaultValue ?? ''
            if (input.placeholder) inputEl.placeholder = input.placeholder
            dialog.appendChild(inputEl)
          }

          const actions = document.createElement('div')
          actions.className = 'uir-dialog-actions'
          const cancelBtn = document.createElement('button')
          cancelBtn.type = 'button'
          cancelBtn.className = 'uir-btn uir-dialog-cancel'
          cancelBtn.textContent = cancelLabel

          const okBtn = document.createElement('button')
          okBtn.type = 'button'
          okBtn.className = danger ? 'uir-btn uir-dialog-confirm uir-btn-danger' : 'uir-btn uir-dialog-confirm uir-btn-primary'
          okBtn.textContent = confirmLabel

          actions.appendChild(cancelBtn)
          actions.appendChild(okBtn)
          dialog.appendChild(actions)
          backdrop.appendChild(dialog)
          document.body.appendChild(backdrop)

          let settled = false
          const abort = () => finish(input ? null : false)
          const finish = (val) => {
            if (settled) return
            settled = true
            openDialogs.delete(abort)
            document.removeEventListener('keydown', onKey, true)
            backdrop.remove()
            try { prevFocus?.focus?.() } catch {}
            resolve(val)
          }
          const onKey = (ev) => {
            if (ev.key === 'Escape') { ev.preventDefault(); finish(input ? null : false) }
            else if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229 && inputEl && document.activeElement === inputEl) { ev.preventDefault(); finish(inputEl.value) }
          }
          openDialogs.add(abort)
          document.addEventListener('keydown', onKey, true)
          backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) finish(input ? null : false) })
          cancelBtn.addEventListener('click', () => finish(input ? null : false))
          okBtn.addEventListener('click', () => finish(input ? inputEl.value : true))

          if (inputEl) { inputEl.focus?.(); inputEl.select?.() }
          else (danger ? cancelBtn : okBtn).focus?.()
        })
      }
      cleanupFns.push(() => {
        for (const abort of [...openDialogs]) {
          try { abort() } catch {}
        }
        openDialogs.clear()
      })

      // --- Settings Page Form Builders ---
      const settingsUi = {
        createRow({ label = '', description = '', control = null }) {
          const row = document.createElement('div')
          row.className = 'uir-settings-row'
          const meta = document.createElement('div')
          meta.className = 'uir-settings-meta'
          if (label) { const l = document.createElement('div'); l.className = 'uir-settings-label'; l.textContent = label; meta.appendChild(l) }
          if (description) { const d = document.createElement('div'); d.className = 'uir-settings-desc'; d.textContent = description; meta.appendChild(d) }
          row.appendChild(meta)
          if (control) {
            const ctrlWrap = document.createElement('div')
            ctrlWrap.className = 'uir-settings-control'
            ctrlWrap.appendChild(control)
            row.appendChild(ctrlWrap)
          }
          return row
        },
        createSelect({ className = '', options = [], value = '', ariaLabel = '', onChange }) {
          const sel = document.createElement('select')
          sel.className = ['uir-select', className].filter(Boolean).join(' ')
          if (ariaLabel) sel.setAttribute('aria-label', ariaLabel)
          for (const opt of options) {
            const o = document.createElement('option')
            o.value = opt.value
            o.textContent = opt.label ?? opt.value
            if (opt.value === value) o.selected = true
            sel.appendChild(o)
          }
          if (onChange) sel.addEventListener('change', () => onChange(sel.value))
          return sel
        },
        createToggle({ checked = false, ariaLabel = '', onChange }) {
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.className = 'uir-toggle'
          btn.setAttribute('role', 'switch')
          btn.setAttribute('aria-checked', checked ? 'true' : 'false')
          if (ariaLabel) btn.setAttribute('aria-label', ariaLabel)
          let state = Boolean(checked)
          btn.addEventListener('click', () => {
            state = !state
            btn.setAttribute('aria-checked', state ? 'true' : 'false')
            onChange?.(state)
          })
          return btn
        },
      }

      function formatResetCountdown(iso) {
        if (!iso) return ''
        const ms = Date.parse(iso) - Date.now()
        if (!Number.isFinite(ms) || ms <= 0) return ''
        const totalMin = Math.max(1, Math.round(ms / 60000))
        const days = Math.floor(totalMin / 1440)
        const hours = Math.floor((totalMin % 1440) / 60)
        const mins = totalMin % 60
        if (days > 0) return hours > 0 ? `${days}d${hours}h` : `${days}d`
        if (hours > 0) return mins > 0 ? `${hours}h${mins}m` : `${hours}h`
        return `${mins}m`
      }

      // Orca StatusBar provider row: icon, optional meter, windows, extras, warning.
      // Read current host props, avoiding stale alternate fibers and localized text.
      function readUsageDisplay(trigger) {
        for (const host of trigger.querySelectorAll?.('span.inline-flex') || []) {
          const parts = fiberPropsOf(host)?.children
          if (!Array.isArray(parts) || !parts[0]?.props?.provider) continue
          const body = parts[2]
          const mode = body?.props?.display ?? body?.[0]?.props?.children?.[1]?.props?.display
          if (mode === 'used' || mode === 'remaining') return mode
        }
        return /残り|\bRemaining\b/i.test(trigger.textContent || '') ? 'remaining' : 'used'
      }

      function readUsageRows(trigger) {
        const rows = []
        for (const host of trigger.querySelectorAll('span.inline-flex')) {
          const parts = fiberPropsOf(host)?.children
          if (!Array.isArray(parts) || parts.length !== 5 || !parts[0]?.props?.provider) continue
          const body = parts[2]
          const windows = []
          const add = (key, w, display) => {
            if (!Number.isFinite(w?.usedPercent) || !['used', 'remaining'].includes(display)) return false
            const usedPercent = Math.max(0, Math.min(100, w.usedPercent))
            const reset = w.resetsAt
            const resetAt = Number.isFinite(reset) ? new Date(reset < 1e11 ? reset * 1000 : reset).toJSON() : reset
            windows.push({ key, display, usedPercent, percent: Math.round(display === 'used' ? usedPercent : 100 - usedPercent), resetAt })
            return true
          }
          if (Array.isArray(body)) {
            if (!body.every(fragment => {
              const p = fragment?.props?.children?.[1]?.props
              if (!p || !fragment.key) return false
              const key = ['headline', 'fallback'].includes(fragment.key) ? p.label : fragment.key
              return add(key || '', p.w, p.display)
            })) continue
          } else {
            const p = body?.props
            if (!p?.limits || !p.template?.startsWith?.('«CUE»')) continue
            for (const key of ['session', 'weekly', 'fableWeekly', 'monthly']) add(key, p.limits[key], p.display)
          }
          if (!windows.length) continue
          const nodes = [...host.children].filter(el => !el.hasAttribute('data-uir-replacement'))
          const end = nodes.length - (parts[4] ? 1 : 0) - (parts[3] ? 2 : 0)
          if (end > 1) rows.push({ host, sources: nodes.slice(1, end), windows })
        }
        return rows
      }

      function usageMeter({ percent, className = '', fillClass = '', tone = '' }) {
        const track = document.createElement('span')
        track.className = ('uir-usage-track ' + className).trim()
        track.setAttribute('aria-hidden', 'true')
        const fill = document.createElement('i')
        fill.className = ('uir-usage-fill ' + fillClass).trim()
        if (tone) fill.dataset.tone = tone
        fill.style.width = Math.min(100, Math.max(0, Number(percent) || 0)) + '%'
        track.appendChild(fill)
        return track
      }

      function usageChip({ label, percent, usedPercent = percent, resetAt, countdown = formatResetCountdown(resetAt),
        warning = 80, critical = 95, classes = {} }) {
        const value = Math.min(100, Math.max(0, Number(percent) || 0))
        const level = usedPercent >= critical ? 'bad' : usedPercent >= warning ? 'warn' : ''
        const span = (part, text, extra = '') => {
          const el = document.createElement('span')
          el.className = ['uir-usage-' + part, classes[part], extra].filter(Boolean).join(' ')
          if (text != null) el.textContent = text
          return el
        }
        const row = span('chip')
        row.appendChild(span('label', label))
        row.appendChild(usageMeter({ percent: value, className: [classes.track, level].filter(Boolean).join(' ') }))
        row.appendChild(span('value', value + '%', level))
        if (countdown) row.appendChild(span('time', countdown))
        return row
      }

      const api = {
        version: RUNTIME_VERSION,
        onDomChange(fn, { selector, ignore } = {}) {
          // Validate at registration so a bad selector cannot break other plugins.
          if (selector) document.querySelector(selector)
          if (ignore) document.querySelector(ignore)
          const listener = { fn, selector, ignore }
          domListeners.add(listener)
          return () => { domListeners.delete(listener); pendingDom.delete(listener) }
        },
        orca: {
          getActiveChat,
          onChatChange(fn, { immediate = false } = {}) {
            chatListeners.add(fn)
            const snap = getActiveChat()
            const sig = snap
              ? [snap.sessionId || '', snap.agent || '', snap.provider || '', snap.model || '', snap.isWorking ? '1' : '0', snap.worktreeId || '', snap.hasNativePermission ? '1' : '0'].join('|')
              : 'none'
            if (lastChatSig === null) {
              lastChatSig = sig
              lastChatSnapshot = snap
            }
            if (immediate) {
              try { fn(snap, null) } catch (e) { console.error('[UIRuntime] onChatChange error:', e) }
            }
            return () => chatListeners.delete(fn)
          },
          getStore,
          getReactProps: fiberPropsOf,
          findReactProps,
          fiberPropsOf,
          getComposers,
          checkHealth,
        },
        bus,
        slots: {
          register: registerSlot,
          mount: (slotName, idOrOpts, maybeOpts) =>
            typeof idOrOpts === 'string'
              ? registerSlot(slotName, { id: idOrOpts, ...(maybeOpts || {}) })
              : registerSlot(slotName, idOrOpts),
          composerLeft: (opts) => registerSlot('composer.left', opts),
          composerRight: (opts) => registerSlot('composer.right', opts),
          composerOverlay: (opts) => registerSlot('composer.overlay', opts),
          messageActions: (opts) => registerSlot('message.actions', opts),
          statusBar: (opts) => registerSlot('statusBar', opts),
          sidebarTop: (opts) => registerSlot('sidebar.top', opts),
          sidebarList: (opts) => registerSlot('sidebar.list', opts),
          settingsPluginPage: (pluginId, opts) => registerSlot('settings.pluginPage', {
            ...opts,
            match: (ctx) => {
              const idMatch = !pluginId || ctx.pluginId === pluginId || ctx.headingText.toLowerCase().includes(String(pluginId).toLowerCase())
              return idMatch && (!opts.match || Boolean(opts.match(ctx)))
            },
          }),
          refresh: () => syncSlots(),
          list: () => [...slotEntries.values()].map((e) => ({
            id: e.id,
            slot: e.slot,
            priority: e.priority,
            mountedCount: mountedSlotHosts.get(e.id)?.size || 0,
          })),
        },
        ui: {
          icons: ICONS,
          icon: (name) => ICONS[name] || '',
          createToolbarButton({ ariaLabel, title, className = '', onClick }) {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = className ? `uir-btn ${className}` : 'uir-btn'
            if (ariaLabel) btn.setAttribute('aria-label', ariaLabel)
            if (title) btn.title = title
            if (onClick) btn.addEventListener('click', onClick)
            return btn
          },
          exitAnimation, dismiss, readUsageDisplay, readUsageRows,
          usageChip,
          usageMeter,
          formatResetCountdown,
          openContextMenu,
          openPopoverMenu,
          openPopoverPanel,
          createPopoverMenu,
          closePopover,
          toast: showToast,
          confirm: (opts) => openDialog({ ...opts, input: null }),
          prompt: (opts) => openDialog({ ...opts, input: { defaultValue: opts?.defaultValue ?? '', placeholder: opts?.placeholder ?? '' } }),
          settings: settingsUi,
        },
        styles: {
          inject: injectStyle,
          remove: removeStyle,
          list: () => [...injectedStyles.entries()].map(([id, r]) => ({ id, layer: r.layer })),
        },
        settings: {
          get: fetchPluginSettings,
          onRefresh(fn) {
            refreshListeners.add(fn)
            syncSettingsPoller()
            return () => {
              refreshListeners.delete(fn)
              syncSettingsPoller()
            }
          },
          watch(pluginKey, fn) {
            let set = settingsWatchers.get(pluginKey)
            if (!set) { set = new Set(); settingsWatchers.set(pluginKey, set) }
            set.add(fn)
            syncSettingsPoller()
            void fetchPluginSettings(pluginKey)
            return () => {
              set.delete(fn)
              if (set.size === 0) settingsWatchers.delete(pluginKey)
              syncSettingsPoller()
            }
          },
        },
        async invoke(pluginKey, commandId, args, timeoutMs = 4000) {
          const fn = window.api?.plugins?.invokeCommand
          if (typeof fn !== 'function') throw new Error('plugins.invokeCommand unavailable')
          return fn({ pluginKey, commandId, args, timeoutMs })
        },
        i18n: {
          isJa,
          t: (ja, en) => isJa() ? ja : en,
        },
        storage(prefix) {
          const p = `uml:${prefix}:`
          return {
            get(k, fallback = null) {
              try {
                const v = localStorage.getItem(p + k)
                return v === null ? fallback : JSON.parse(v)
              } catch { return fallback }
            },
            set(k, v) {
              try { localStorage.setItem(p + k, JSON.stringify(v)) } catch {}
            },
            remove(k) {
              try { localStorage.removeItem(p + k) } catch {}
            },
          }
        },
        debug: {
          inspect() {
            const chat = getActiveChat()
            return {
              version: RUNTIME_VERSION,
              activeChat: chat ? { sessionId: chat.sessionId, agent: chat.agent, provider: chat.provider, model: chat.model, isWorking: chat.isWorking } : null,
              slots: api.slots.list(),
              styles: api.styles.list(),
              domListeners: domListeners.size,
              chatListeners: chatListeners.size,
              busEvents: [...busListeners.keys()],
              health: checkHealth(),
            }
          },
        },
      }

      window.UIRuntime = api
      window.UIModuleLoaderCore = api
      scheduleDomTick()
      return api
    },
    unmount() {
      for (const fn of cleanupFns.splice(0)) { try { fn() } catch {} }
      delete window.UIRuntime
      delete window.UIModuleLoaderCore
    },
  })
})()
