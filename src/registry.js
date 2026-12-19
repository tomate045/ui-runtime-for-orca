function registerSlot(slotName, opts) {
  if (slotEntries.has(opts.id)) unmountSlotEntry(opts.id)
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
