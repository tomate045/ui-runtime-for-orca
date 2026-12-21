export default function createChatHost({ findReactProps: findProps, getStore }, window, document) {
  const fiberPropsOf = (el, match, maxDepth) => findProps(el, match, { maxDepth })
  function findNativePermissionPicker(root, buttonSelector) {
    if (!root || typeof findProps !== 'function') return null
    const slot = root.querySelector?.('[data-composer-control="permissions"]')
    if (!slot) return null
    const target = buttonSelector ? slot.querySelector?.(buttonSelector) : slot
    if (!target) return null
    return findProps(target, (p) => Array.isArray(p?.modes) && typeof p?.onSelect === 'function', { maxDepth: 80 }) || null
  }

  function readModelInfo(root, toolbar) {
    if (!root && !toolbar) return { slot: null, labelNode: null, picker: null, selectedModel: null }
    const slot = toolbar?.querySelector?.('[data-composer-control="model"]') || root?.querySelector?.('[data-composer-control="model"]') || null
    if (!slot) return { slot: null, labelNode: null, picker: null, selectedModel: null }
    const labelNode = slot.querySelector?.('[data-composer-label] .truncate') || null
    if (typeof findProps !== 'function') return { slot, labelNode, picker: null, selectedModel: null }
    const target = labelNode || slot.querySelector?.('button') || slot
    const picker = findProps(target, (p) => Boolean(p?.model && Array.isArray(p.options) && p.pendingIds), { maxDepth: 80 }) || null
    const hs = picker?.harnessSwitch
    const pendingSwitchModel = hs?.pendingSwitch
      ? (hs.pendingSwitch.model ?? hs.pickedTargetSelection?.options?.model ?? hs.targetModelLabel ?? null)
      : null
    const selectedModel = pendingSwitchModel ?? picker?.model?.fallbackModel ?? picker?.model?.kind?.currentValue ?? null
    return { slot, labelNode, picker, selectedModel }
  }

  function readSessionIdentity(root) {
    if (!root || typeof findProps !== 'function') return { sessionId: null, paneKey: null }
    const props = findProps(
      root,
      (p) =>
        (typeof p?.sessionId === 'string' && p.sessionId.length > 0) ||
        (typeof p?.session?.sessionId === 'string' && p.session.sessionId.length > 0) ||
        (typeof p?.paneKey === 'string' && p.paneKey.length > 0),
      { maxDepth: 80 }
    )
    const sessionId = (typeof props?.sessionId === 'string' && props.sessionId) ||
      (typeof props?.session?.sessionId === 'string' && props.session.sessionId) ||
      null
    const paneKey = (typeof props?.paneKey === 'string' && props.paneKey) || null
    return { sessionId, paneKey }
  }

  const COMPOSER_SEL = '[data-native-chat-composer-scope]'
  const EDITOR_SEL = '[data-native-chat-prompt-editor]'
  const collectFiberProps = (el, predicates, maxDepth = 40) => {
    const result = {}
    const entries = Object.entries(predicates)
    if (!el || entries.length === 0) return result
    let remaining = entries.length
    fiberPropsOf(el, (p) => {
      if (!p) return false
      for (let i = 0; i < entries.length; i++) {
        const [key, match] = entries[i]
        if (key in result) continue
        if (match(p)) {
          result[key] = p
          if (--remaining === 0) return true
        }
      }
      return false
    }, maxDepth)
    return result
  }

  const getPaneContext = (root) => {
    const ed = root.querySelector(EDITOR_SEL)
    const scope = ed?.closest(COMPOSER_SEL) || root.querySelector(COMPOSER_SEL)
    const composerStart = scope || ed
    const {
      agent: agentProps = null,
      session: sessionProps = null,
      working: workingProps = null,
      disabled: disabledProps = null,
      worktree: worktreeProps = null,
    } = collectFiberProps(composerStart, {
      agent: (p) => typeof p?.agent === 'string' && p.agent.trim() !== '',
      session: (p) => (typeof p?.sessionId === 'string' && p.sessionId.trim() !== '') ||
        (typeof p?.structuredTransport?.sessionId === 'string' && p.structuredTransport.sessionId.trim() !== ''),
      working: (p) => typeof p?.isWorking === 'boolean',
      disabled: (p) => typeof p?.disabled === 'boolean',
      worktree: (p) => (typeof p?.worktreeId === 'string' && (p.worktreeId.includes('::') || p.worktreeId.startsWith('folder:'))) ||
        (typeof p?.structuredTransport?.worktreeId === 'string' && (p.structuredTransport.worktreeId.includes('::') || p.structuredTransport.worktreeId.startsWith('folder:'))),
    }, 40)

    const {
      messages: rootMessagesProps = null,
      agent: rootAgentProps = null,
      session: rootSessionProps = null,
    } = collectFiberProps(root, {
      messages: (p) => Array.isArray(p?.session?.messages),
      agent: (p) => (typeof p?.agent === 'string' && p.agent.trim() !== '') || (typeof p?.activeAgent === 'string' && p.activeAgent.trim() !== ''),
      session: (p) => typeof p?.sessionId === 'string' && p.sessionId.trim() !== '',
    }, 40)

    const resolvedWorktreeId = (typeof worktreeProps?.worktreeId === 'string' && (worktreeProps.worktreeId.includes('::') || worktreeProps.worktreeId.startsWith('folder:')))
      ? worktreeProps.worktreeId
      : (typeof worktreeProps?.structuredTransport?.worktreeId === 'string' && (worktreeProps.structuredTransport.worktreeId.includes('::') || worktreeProps.structuredTransport.worktreeId.startsWith('folder:')))
        ? worktreeProps.structuredTransport.worktreeId
        : ''
    const resolvedSessionId = (typeof sessionProps?.sessionId === 'string' && sessionProps.sessionId.trim())
      ? sessionProps.sessionId
      : (typeof sessionProps?.structuredTransport?.sessionId === 'string' && sessionProps.structuredTransport.sessionId.trim())
        ? sessionProps.structuredTransport.sessionId
        : ''
    const composerProps = (agentProps || sessionProps || workingProps || disabledProps || worktreeProps)
      ? {
          ...(worktreeProps || {}),
          ...(workingProps || {}),
          ...(disabledProps || {}),
          ...(sessionProps || {}),
          ...(agentProps || {}),
          ...(resolvedWorktreeId ? { worktreeId: resolvedWorktreeId } : {}),
          ...(resolvedSessionId ? { sessionId: resolvedSessionId } : {}),
        }
      : null
    const rootProps = rootMessagesProps || rootAgentProps || rootSessionProps || null
    const agent = agentProps?.agent || rootAgentProps?.agent || rootAgentProps?.activeAgent || ''
    const sessionId = resolvedSessionId || scope?.dataset?.nativeChatComposerScope || rootSessionProps?.sessionId || ''
    const attrWorking = root.getAttribute('data-native-chat-working')
    const working = attrWorking === 'true' ? true : attrWorking === 'false' ? false : workingProps?.isWorking === true
    const disabled = ed?.getAttribute('contenteditable') === 'false' || disabledProps?.disabled === true
    return { root, ed, scope, agent, sessionId, working, disabled, composerProps, rootProps }
  }

  const readOrcaNativeSuggest = () => {
    const st = getStore()?.getState?.()?.settings
    if (st && typeof st === 'object') return st.nativeChatPromptSuggestions !== false
    return null
  }
  const writeOrcaNativeSuggest = async (enabled) => {
    const update = getStore()?.getState?.()?.updateSettings
    if (typeof update === 'function') {
      try { await update({ nativeChatPromptSuggestions: enabled }); return true } catch {}
    }
    if (typeof window.api?.settings?.set === 'function') {
      try { await window.api.settings.set({ nativeChatPromptSuggestions: enabled }); return true } catch {}
    }
    return false
  }

  const findPluginSettingRows = () => {
    if (!document.querySelector('.settings-view-shell')) return []
    const rows = []
    const seen = new Set()
    for (const el of document.querySelectorAll('.settings-view-shell [data-stacked]')) {
      const outer = el.parentElement
      if (!outer || seen.has(outer)) continue
      const props = fiberPropsOf(outer, (p) => p?.setting?.key && typeof p?.onWrite === 'function', 12)
      if (!props) continue
      seen.add(outer)
      rows.push({ el: outer, setting: props.setting, value: props.value, onWrite: props.onWrite })
    }
    return rows
  }

  function resolveWorktreeCwd(composerProps) {
    const id = composerProps?.worktreeId || getStore()?.getState?.()?.activeWorktreeId
    if (typeof id !== 'string') return ''
    if (id.startsWith('folder:')) return id.slice('folder:'.length).trim()
    const separator = id.indexOf('::')
    return separator < 0 ? '' : id.slice(separator + 2).trim()
  }

  function listTabAgents() {
    const tabs = getStore()?.getState?.()?.unifiedTabsByWorktree
    const agents = new Set()
    for (const group of Object.values(tabs || {})) {
      if (!Array.isArray(group)) continue
      for (const tab of group) {
        const agent = tab?.agent || tab?.agentType || tab?.agentSessionAgent
        if (typeof agent === 'string' && agent) agents.add(agent)
      }
    }
    return [...agents]
  }

  return {
    resolveWorktreeCwd, listTabAgents,
    findNativePermissionPicker, readModelInfo, readSessionIdentity, getPaneContext,
    readOrcaNativeSuggest, writeOrcaNativeSuggest, findPluginSettingRows,
    editorOf: el => el?.closest?.(EDITOR_SEL),
    messageProps: item => fiberPropsOf(item, p => p?.message && ['user', 'assistant'].includes(p.message.role), 30),
    transcriptProps: item => fiberPropsOf(item, p => Array.isArray(p?.messages) &&
      typeof p.scopeKey === 'string' && typeof p.agentName === 'string', 40),
  }
}
