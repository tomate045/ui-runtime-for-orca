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
