// UI Runtime v1.8.0 — shared Orca adapters, named UI slots, native-look primitives, layered styles & utilities
(() => {
  if (!window.UIModuleLoader?.register) return

  const RUNTIME_VERSION = '1.8.0'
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

  // @include react

  // @include host

  // @include chat-host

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
      const settingsReqSeq = new Map()
      const settingsAppliedSeq = new Map()

      let openPopover = null
      let mounted = true
      let rafScheduled = false
      let rafId = null
      let rafTimerId = null
      let lastChatSig = null
      let lastChatSnapshot = null
      let cachedStore = null

      // @include store

      // @include composer

      // @include slots

      // @include dom

      // @include popovers

      // @include toasts

      // @include settings

      // @include registry

      // @include dialogs

      // @include usage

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
            const sig = chatSignature(snap)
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
          ...createHostAdapters(getStore),
          chat: createChatHost({ findReactProps, getStore }, window, document),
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
