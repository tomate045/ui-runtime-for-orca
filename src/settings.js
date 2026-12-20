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

const missingSettings = new Set()
async function fetchPluginSettings(pluginKey) {
  const fn = window.api?.plugins?.getSettings
  if (typeof fn !== 'function') {
    if (mounted && !settingsCache.has(pluginKey)) missingSettings.add(pluginKey)
    return null
  }
  const seq = (settingsReqSeq.get(pluginKey) || 0) + 1
  settingsReqSeq.set(pluginKey, seq)
  try {
    const res = await fn({ pluginKey })
    if (!mounted) return null
    const appliedSeq = settingsAppliedSeq.get(pluginKey) || 0
    if (seq < appliedSeq) {
      return settingsCache.has(pluginKey) ? settingsCache.get(pluginKey).value : null
    }
    settingsAppliedSeq.set(pluginKey, seq)
    const val = (res && typeof res === 'object') ? (res.values ?? res.settings ?? res) : res
    const json = JSON.stringify(val ?? null)
    const prev = settingsCache.get(pluginKey)
    settingsCache.set(pluginKey, { value: val, json })
    const recovered = missingSettings.delete(pluginKey)
    if (recovered || (prev && prev.json !== json)) {
      const set = settingsWatchers.get(pluginKey)
      if (set) for (const cb of set) { try { cb(val, prev?.value ?? null) } catch {} }
    }
    return val
  } catch {
    if (mounted && !settingsCache.has(pluginKey)) missingSettings.add(pluginKey)
    return mounted ? (settingsCache.get(pluginKey)?.value ?? null) : null
  }
}

const refreshListeners = new Set()
function refreshSettings() {
  for (const key of settingsWatchers.keys()) void fetchPluginSettings(key)
  for (const fn of refreshListeners) { try { fn() } catch {} }
}
let settingsTimer = null
let settingsCloseTimer = null
let wasSettingsOpen = false
function stopSettingsPoller() {
  if (settingsTimer !== null) {
    clearInterval(settingsTimer)
    settingsTimer = null
  }
}
function syncSettingsPoller() {
  const hasListeners = settingsWatchers.size > 0 || refreshListeners.size > 0
  const isSettingsOpen = Boolean(document.querySelector?.('.settings-view-shell'))
  const active = mounted &&
    hasListeners &&
    document.visibilityState !== 'hidden' &&
    isSettingsOpen
  if (wasSettingsOpen && !isSettingsOpen && mounted && hasListeners) {
    refreshSettings()
    if (settingsCloseTimer !== null) clearTimeout(settingsCloseTimer)
    settingsCloseTimer = setTimeout(() => {
      settingsCloseTimer = null
      if (mounted && (settingsWatchers.size > 0 || refreshListeners.size > 0)) refreshSettings()
    }, 300)
  }
  wasSettingsOpen = isSettingsOpen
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
  if (settingsCloseTimer !== null) {
    clearTimeout(settingsCloseTimer)
    settingsCloseTimer = null
  }
  wasSettingsOpen = false
  window.removeEventListener?.('focus', onFocusRefreshSettings)
  settingsWatchers.clear()
  settingsCache.clear()
  missingSettings.clear()
  settingsReqSeq.clear()
  settingsAppliedSeq.clear()
})
