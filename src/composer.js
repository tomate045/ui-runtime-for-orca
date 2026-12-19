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

function chatSignature(snap) {
  return snap
    ? [snap.sessionId || '', snap.paneKey || '', snap.agent || '', snap.provider || '', snap.model || '', snap.isWorking ? '1' : '0', snap.worktreeId || '', snap.hasNativePermission ? '1' : '0'].join('|')
    : 'none'
}

function notifyChatChangeIfNeeded(frameCache = null) {
  if (chatListeners.size === 0) return
  const snap = getActiveChat(frameCache)
  const sig = chatSignature(snap)
  if (sig === lastChatSig) return
  const prev = lastChatSnapshot
  lastChatSig = sig
  lastChatSnapshot = snap
  for (const fn of chatListeners) {
    try { fn(snap, prev) } catch (e) { console.error('[UIRuntime] onChatChange error:', e) }
  }
}
