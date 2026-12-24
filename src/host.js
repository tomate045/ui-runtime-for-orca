// Keep renderer chunk discovery scoped to one runtime mount.
function createHostAdapters(getStore) {
  // Pure parsers matching Orca's execution-host / workspace-id formats (avoids importing internal chunks).
  const parseExecutionHost = (value) => {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (!trimmed) return null
    if (trimmed === 'local') return { kind: 'local', id: 'local' }
    const isSsh = trimmed.startsWith('ssh:')
    if (!isSsh && !trimmed.startsWith('runtime:')) return null
    const raw = trimmed.slice(isSsh ? 4 : 8)
    if (!raw || raw.includes('|')) return null
    try {
      const decoded = decodeURIComponent(raw)
      if (!decoded) return null
      return isSsh
        ? { kind: 'ssh', id: `ssh:${raw}`, targetId: decoded }
        : { kind: 'runtime', id: `runtime:${raw}`, environmentId: decoded }
    } catch { return null }
  }
  const parseRowHost = (identity) => {
    if (typeof identity !== 'string') return undefined
    const sep = identity.indexOf('|')
    if (sep <= 0) return undefined
    return parseExecutionHost(identity.slice(0, sep))?.id
  }
  const resolveRuntimeTarget = (hostId) => {
    const host = parseExecutionHost(hostId)
    if (!host || host.id === 'runtime:unresolved-owner') return null
    return host.kind === 'runtime'
      ? { kind: 'environment', environmentId: host.environmentId }
      : { kind: 'local' }
  }
  const workspaceKindOf = (wid) =>
    wid === 'global-floating-terminal' ? 'floating'
      : (typeof wid === 'string' && wid.startsWith('folder:') && wid.length > 7) ? 'folder'
      : 'git-worktree'

  const buildSessionOps = (adapter) => {
    if (!adapter || ['currentRevision', 'matchRevision', 'hasCapability', 'callRpc'].some((k) => typeof adapter[k] !== 'function')) {
      return { deleteSession: null, renameSession: null }
    }
    const resolveRemoteOptions = async (target, session, capability) => {
      if (target.kind !== 'environment') return undefined
      const environmentId = target.environmentId
      const revision = session.pairingRevision === undefined
        ? adapter.currentRevision(environmentId) : adapter.matchRevision(environmentId, session.pairingRevision)
      if (revision === undefined) throw new Error('host-unavailable')
      if (capability && !await adapter.hasCapability(environmentId, capability)) throw new Error('host-unavailable')
      return { expectedEnvironmentPairingRevision: revision }
    }
    return {
      deleteSession: async (session) => {
        if (!session?.id || !session?.hostId) throw new Error('host-unavailable')
        const target = resolveRuntimeTarget(session.hostId)
        if (!target) throw new Error('host-unavailable')
        const options = await resolveRemoteOptions(target, session, 'agentSession.delete.v1')
        return adapter.callRpc(target, 'agentSession.delete', { sessionId: session.id }, options)
      },
      renameSession: async (session, name) => {
        const trimmed = typeof name === 'string' ? name.trim() : ''
        if (!trimmed) throw new Error('empty-name')
        if (!session?.id || !session?.hostId) throw new Error('host-unavailable')
        const target = resolveRuntimeTarget(session.hostId)
        if (!target) throw new Error('host-unavailable')
        const options = await resolveRemoteOptions(target, session, null)
        return adapter.callRpc(target, 'agentSession.rename', { sessionId: session.id, name: trimmed }, options)
      },
    }
  }

  const chunkCache = new Map()
  const importPreloadedChunk = (url) => {
    if (chunkCache.has(url)) return chunkCache.get(url)
    const pending = import(url).then((mod) => mod || null, () => {
      chunkCache.delete(url)
      return null
    })
    chunkCache.set(url, pending)
    return pending
  }
  const preloadedUrls = () =>
    [...new Set([...document.querySelectorAll('link[rel="modulepreload"]')].map((link) => link.href))]
  const importPreloadedBy = async (urls, pattern, matchPathname = false) => {
    const matched = urls.filter((url) => {
      try { return pattern.test(matchPathname ? new URL(url).pathname : url) } catch { return false }
    })
    return (await Promise.all(matched.map(importPreloadedChunk))).filter(Boolean)
  }

  const workspaceStore = () => {
    const store = getStore()
    const state = store?.getState?.()
    return state && 'unifiedTabsByWorktree' in state && 'activeWorktreeId' in state ? store : null
  }

  function newChatAdapter() {
    const pickUnique = (values, matches) => {
      const hits = new Set(values.filter((value) => {
        try { return matches(value) } catch { return false }
      }))
      return hits.size === 1 ? hits.values().next().value : null
    }
    const fnSource = (value) => Function.prototype.toString.call(value)
    const fnWith = (values, ...patterns) => pickUnique(values, (value) =>
      typeof value === 'function' && patterns.every((pattern) => typeof pattern === 'function' ? pattern(value, fnSource(value)) : pattern.test(fnSource(value))))

    return async () => {
      const urls = preloadedUrls()
      const importBy = (pattern) => importPreloadedBy(urls, pattern, true)
      const exportsOf = (mods) => mods.flatMap((mod) => Object.values(mod))
      const [storeMods, activationMods, statusMods, catalogMods] = await Promise.all([
        importBy(/\/client-[\w$-]+\.js$/),
        importBy(/\/worktree-activation-[\w$-]+\.js$/),
        importBy(/\/runtime-status-owner-[\w$-]+\.js$/),
        importBy(/\/agent-catalog-[\w$-]+\.js$/),
      ])
      const storeExports = exportsOf(storeMods)
      const activationExports = exportsOf(activationMods)
      const statusExports = exportsOf(statusMods)
      const catalogExports = exportsOf(catalogMods)

      const store = workspaceStore() || pickUnique(storeExports, (value) =>
        typeof value?.subscribe === 'function' && typeof value?.getState === 'function' &&
        'activeWorktreeId' in value.getState() && 'unifiedTabsByWorktree' in value.getState())
      // worktree-activation-*.js in modulepreload exports launchAgentInNewTabWithOutcome under a minified name.
      const launch = fnWith(activationExports, (v) => v.length === 1, /\.agent\b/, /\btry\s*\{/, /\bcatch\b/)
      const rpc = fnWith(storeExports, (v) => v.length === 3, /agentSession\.rewind/, /timeoutMs/)
      const focus = fnWith(storeExports, /\.cancel\(\)/, /\.reclaim\(/, /pointerdown/, /\brequest\s*:/)
      const terminalFocus = fnWith(storeExports, /requestAnimationFrame\(/, /data-terminal-chat-view/, /\.xterm-helper-textarea/, /shouldFocus/)
      const detectedIds = fnWith(activationExports, (v) => v.length === 2, /return\s+[\w$]+\?[\w$]+\([\w$]+,[\w$]+\):null/)
      const detect = fnWith(activationExports, (v) => v.length === 2, /Promise\.resolve\(\[\]\)/, (v, s) => !/listSessions/.test(s))
      // The host selector also returns {kind, worktreeId}. Preferences delegates with that object.
      const preferences = fnWith(activationExports, (v) => v.length === 2, /\breturn\s+[\w$]+\(\s*[\w$]+\s*,\s*\{\s*kind\s*:/, /\bworktreeId\b/, (v, s) => !/JSON\.stringify/.test(s))
      const available = fnWith(activationExports, /\bexecutionHostId\b/, /\.filter\(/, /\bnew Set\b/)
      const programStatus = fnWith(activationExports, /\bprogram\s*:/, /\bchatEligibility\s*:/, /\bcatalogReady\s*:/)
      const availabilityTarget = fnWith(activationExports, /\bowner\s*:/, /\.worktreeId\b/, /[`'"]ssh:[`'"]/)
      const watchAvailability = fnWith(activationExports, /\.executionHostId\b/, /\.runtimeId\b/,
        /\.pairingRevision\b/, /\.holders\b/, /queueMicrotask\(/)
      const availabilityModel = fnWith(activationExports, /\.get\(/, /\?\.model\b/)
      const availListeners = [...new Set(activationExports)].filter((v) => typeof v === 'function' && v.length === 1 && /\.add\(/.test(fnSource(v)) && /\.delete\(/.test(fnSource(v)))
      const onAvailabilityChange = availListeners.length
        ? (cb) => { const unsubs = availListeners.map((fn) => fn(cb)); return () => { for (const u of unsubs) if (typeof u === 'function') u() } }
        : null
      const nativeAvailability = programStatus && availabilityTarget && watchAvailability && onAvailabilityChange
        ? { programStatus, availabilityTarget, watchAvailability, availabilityModel, onAvailabilityChange }
        : null
      const hostAgents = fnWith(activationExports, (v) => v.length === 2, /\bnew Set\b/, /\.map\(/, /\.agent\b/, (v, s) => !/managedRuntime/.test(s))
      const hostStatuses = fnWith(statusExports, (v) => v.length === 0, /\.readStatuses\(\)/)
      const agentLabel = fnWith(catalogExports, (v) => v.length === 1, /\.find\(/, /\?\.label\b/)
      // 添付は起動の引数では渡せず、起動計画に載せる。planLaunch が経路を決め、sealPlan が中身を足した計画を起動できる形にする。
      const planLaunch = fnWith(activationExports, (v) => v.length === 2, /requestedSurface\s*===\s*[`'"]chat[`'"]/, /selectedExecutionHostId/, /\bforkFrom\b/)
      const sealPlan = fnWith(activationExports, (v) => v.length === 1, /\bbegin\s*:/, /\blaunch\s*:\s*async\b/, /chatLaunchOptions/)
      const resolved = {
        store, launch, rpc, focus, terminalFocus, detectedIds, detect, preferences, available,
        nativeAvailability, hostAgents, hostStatuses, agentLabel,
        planLaunch, sealPlan,
      }
      return { resolved, hasPreloads: urls.length > 0 }
    }
  }

  // Orca の modulepreload から、チャンクのハッシュや短縮 export 名に依存せず探す。
  const pickUniqueExport = (modules, pred) => {
    const hits = new Set()
    for (const m of modules) {
      for (const v of Object.values(m)) {
        try { if (pred(v)) hits.add(v) } catch {}
      }
    }
    return hits.size === 1 ? hits.values().next().value : null
  }
  const pickUnique = (modules, pred) => pickUniqueExport(modules, (v) =>
    typeof v === 'function' && pred(v, Function.prototype.toString.call(v)))
  const pickStore = (modules) => pickUniqueExport(modules, (v) =>
    typeof v?.getState === 'function' && 'unifiedTabsByWorktree' in v.getState())
  const isHistoryOpener = (v, s) =>
    v.length === 2 && /kind\s*:\s*[`'"]history[`'"]/.test(s) && /\bstructuredSession\s*:/.test(s)
  const isCapabilityCheck = (v, s) =>
    v.length >= 2 && /\{\s*supported\s*:/.test(s) && /\[0\]/.test(s) && !/\bruntimeId\s*:/.test(s)
  const isSessionRpc = (v, s) => v.length === 3 && /agentSession\.rewind/.test(s) && /timeoutMs/.test(s)
  const isCurrentRevision = (v, s) =>
    v.length === 1 && /\.revision\b/.test(s) && /kind\s*:\s*[`'"]environment[`'"]/.test(s) && /\benvironmentId\s*:/.test(s)
  const resolveSessionAdapter = (mods) => ({
    currentRevision: pickUnique(mods, isCurrentRevision),
    matchRevision: pickUnique(mods, (v, s) => v.length === 2 && /\bnew Set\b/.test(s) && /for\s*\(\s*;[^;]*\.has\([^;]*&&\s*![\w$]+\.has\(/.test(s) && /\.add\(/.test(s) && /\.get\(/.test(s)),
    hasCapability: pickUnique(mods, isCapabilityCheck),
    callRpc: pickUnique(mods, isSessionRpc),
  })
  const OPEN_CHUNK_FILE_RE = /^open-existing-structured-session-[\w$-]+\.js$/
  const loadDeferredHistoryOpener = async (hrefs, invokeWorker) => {
    const anchor = hrefs.find((url) => {
      try { return /\/(?:App|client)-[\w$-]+\.js$/.test(new URL(url).pathname) } catch { return false }
    })
    if (!anchor) return null
    const assetsBase = new URL('./', anchor)
    const reply = await invokeWorker({ op: 'resolve-history-opener' })
    if (!reply?.ok || typeof reply.file !== 'string' || !OPEN_CHUNK_FILE_RE.test(reply.file)) return null
    const target = new URL('./' + reply.file, assetsBase)
    const mod = await importPreloadedChunk(target.href)
    return mod ? pickUnique([mod], isHistoryOpener) : null
  }
  async function loadHistory(invokeWorker) {
    const hrefs = preloadedUrls()
    const [storeMods, open] = await Promise.all([
      importPreloadedBy(hrefs, /\/client-[^/]+\.js$/),
      loadDeferredHistoryOpener(hrefs, invokeWorker),
    ])
    const store = workspaceStore() || pickStore(storeMods)
    const adapter = resolveSessionAdapter(storeMods)
    return { store, open, adapter, hasPreloads: hrefs.length > 0 }
  }
  async function loadTabNaming() {
    const hrefs = preloadedUrls()
    const mods = await importPreloadedBy(hrefs, /\/structured-chat-tab-name-[\w$-]+\.js$/)
    const getSavedName = pickUnique(mods, (v, s) =>
      v.length === 2 && /\.savedName\b/.test(s) && !/\.get\(/.test(s) && !/\.customLabel\b/.test(s))
    const getStatusFeed = pickUnique(mods, (v, s) =>
      v.length === 1 && /\.get\(/.test(s) && /\.set\(/.test(s) && !/\.getNamingSnapshot/.test(s))
    return { getSavedName, getStatusFeed }
  }
  // App-*.js のタブ操作の入口（Ctrl+W・タブの × と同じ）。{ type: 'close', target: { kind: 'tab', worktreeId, tabId } } で
  // 実行中チャットやピン留めの確認ダイアログを含めて純正どおりに閉じる。
  const isTabCommand = (v, s) => v.length === 1 && /\.type===[`'"]close[`'"]/.test(s) &&
    /[`'"]previous-recent[`'"]/.test(s) && /\bskipEmptyCheck\b/.test(s)
  async function loadTabCommands() {
    const mods = await importPreloadedBy(preloadedUrls(), /\/App-[\w$-]+\.js$/, true)
    return { dispatch: pickUnique(mods, isTabCommand) }
  }
  // @include chat-composer
  return { loadHistory, loadChatComposer, loadNewChat: newChatAdapter(), loadTabNaming, loadTabCommands, buildSessionOps, parseRowHost, workspaceKindOf }
}
