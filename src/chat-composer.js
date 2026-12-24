  // 会話を始める前に、純正の入力欄（NativeChatComposer）を好きな場所へ載せる。
  // Orca 自身がワークツリー作成中のチャットで使っているのと同じ渡し方で、添付・権限・モデル・@・/・下書きはすべて純正が持つ。
  const createChatComposer = ({ clients, composerModule, optionsModules, appearanceModule, dropModule }) => {
    const sourceOf = (value) => (typeof value === 'function' ? Function.prototype.toString.call(value) : '')
    const valuesOf = (mods) => (Array.isArray(mods) ? mods : [mods]).flatMap((mod) => Object.values(mod ?? {}))
    const pick = (mods, ...patterns) => {
      const hits = new Set(valuesOf(mods).filter((value) => patterns.every((pattern) =>
        typeof pattern === 'function' ? pattern(value) : pattern.test(sourceOf(value)))))
      return hits.size === 1 ? hits.values().next().value : null
    }
    // React 本体は Orca と同じ実体を使う（client の CommonJS 包み。引数なしで module.exports を返す）
    // 複数の client-*.js（動的 modulepreload を含む）で短縮 export 名（t など）が衝突するため、Object.assign で潰さず全値を走査する。
    const libs = [...new Set(valuesOf(clients))].filter((value) => typeof value === 'function' && value.length === 0 &&
      /^\(\)=>\([\s\S]{0,200}\.exports\)$/.test(sourceOf(value))).map((load) => { try { return load() } catch { return null } })
    const React = libs.find((lib) => lib?.useState && lib.createElement)
    const createRoot = libs.find((lib) => lib?.createRoot)?.createRoot
    const createPortal = libs.find((lib) => lib?.createPortal)?.createPortal
    const args = (count) => (value) => value?.length === count
    const parts = {
      React, createRoot, createPortal,
      TooltipProvider: pick(clients, args(1), /\bskipDelayDuration\b/, /\bdisableHoverableContent\b/, /tooltip-provider/),
      setDraft: pick(clients, /\bpastedTextFiles\b/, /\bskillOrigin\b/, /\btargetSelection\b/, /`immediate`|'immediate'|"immediate"/, (value) => value.length >= 3),
      agentDefaults: pick(clients, args(2), /agentLaunchChoices\?\.\[/, /nativeChatSessionOptions\?\.codex/),
      Composer: pick(composerModule, (value) => /draftScopeKey\?\?\w+\.paneKey/.test(sourceOf(value?.render))),
      useAppearance: pick(appearanceModule, /nativeChatFontSize/),
      DropZone: pick(dropModule, args(1), /\bacceptsBrowserFiles\b/, /\bonPointerDownCapture\b/),
      initialOptions: pick(optionsModules, args(3), /newLaunch\?\{newChat:!0\}:\{\}/),
      builtinCatalog: pick(optionsModules, /^function [\w$]+\(([\w$]+)\)\{return [\w$]+\(\1\)\?[\w$]+\(\1\)\?\?([\w$]+):\2\}$/),
      mergeCatalog: pick(optionsModules, args(4), /catalogNamesConfiguredModel/, /coherentCatalog/),
      resolveOptions: pick(optionsModules, args(4), /optionsAnswerPresent/, /interactionMode/),
      listOptions: pick(optionsModules, args(1), /declaredDefaultEffort/),
    }
    const missing = Object.keys(parts).filter((name) => !parts[name])
    if (missing.length) return { missing }

    const h = React.createElement
    // 選択肢の一覧。picks（この画面で選んだもの）だけが起動時に渡り、残りは Orca の設定の既定を表示する。
    const optionsFor = ({ agent, target, settings, catalog, picks = {} }) => {
      if (!agent) return []
      try {
        const defaults = parts.agentDefaults(settings, agent, 'chat')
        let state = parts.initialOptions(agent, target ?? { kind: 'local' }, { newLaunch: true, seedsModel: defaults?.model !== undefined })
        if (catalog) {
          const models = (catalog.models ?? []).map((model) => ({ ...model, efforts: model.efforts ?? [] }))
          state = parts.mergeCatalog(state, parts.builtinCatalog(agent), { ...catalog, models }, { newLaunch: true })
        }
        return parts.listOptions(parts.resolveOptions(state, defaults, picks)).map((option) => ({ ...option, settable: true }))
      } catch (error) {
        console.warn('[UIRuntime] composer options:', error)
        return []
      }
    }

    class Boundary extends React.Component {
      constructor(props) { super(props); this.state = { failed: false } }
      static getDerivedStateFromError() { return { failed: true } }
      componentDidCatch(error) { this.props.onFail(error) }
      render() { return this.state.failed ? null : this.props.children }
    }
    // read() は毎回の描画で使う値を返す: { scope, agent, worktreeId, target, environmentId, options, notice, canSwitchAgent }
    // host に純正の「落とせる範囲」を作り、その中へ content（呼び出し側の画面）を入れ、画面内の slot に入力欄を出す。
    // 画面全体が純正の見た目の設定（会話の幅・文字の大きさ）を受け継ぐ。
    const mount = (host, { content, slot, className,  read, send, setOption, switchAgent, onDraftChange, onReady, onFail, initialText = '' }) => {
      const composerRef = { current: null }
      const listeners = new Set()
      let rendered = 0
      const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
      const editor = () => slot.querySelector('[data-native-chat-prompt-editor]')
      const text = () => [...(editor()?.children ?? [])].map((line) => line.textContent).join('\n')
      const surface = {
        getSnapshot: () => read().options, demandModelCatalog() {}, subscribe,
        setOption: async (id, value) => { setOption(id, value); return { snapshot: read().options } },
        invokeAction: async () => ({ snapshot: read().options }),
      }
      const capture = () => () => true
      const dispatchCommand = async () => ({ handled: false, accepted: false, error: null })
      function Shell() {
        React.useSyncExternalStore(subscribe, () => rendered)
        const style = parts.useAppearance()
        const [notice, setNotice] = React.useState(null)
        const { scope, agent, worktreeId, target, environmentId, options, canSwitchAgent } = read()
        const onError = React.useCallback((message, detail) => setNotice(message ? { text: message, ...(detail?.errorText ? { errorText: detail.errorText } : {}) } : null), [])
        React.useEffect(() => { onReady?.() }, [])
        const remote = Boolean(environmentId)
        const scheme = style?.colorScheme
        const adopt = React.useCallback((el) => { if (el) el.append(content) }, [])
        return h(parts.DropZone, { className }, h('div', { className: `native-chat-appearance ${scheme === 'dark' ? 'nc-d' : scheme === 'light' ? 'nc-l' : ''}`, 'data-native-chat-scheme': scheme, style: { ...style, display: 'contents' } },
          h('div', { ref: adopt, style: { display: 'contents' } }),
          createPortal(h(parts.Composer, {
            ref: composerRef, terminalTabId: `${scope}:tab`, paneKey: `${scope}:composer`, draftScopeKey: scope, targetPtyId: null,
            agent, workspacePending: true,
            notices: notice ? [{ key: 'composer-error', kind: 'error', ...notice, onDismiss: () => setNotice(null) }] : [],
            structuredTransport: {
              capturePresentation: capture, dispatchCommand, send, optionsSurface: surface, optionSnapshot: options, onError,
              harnessSwitch: canSwitchAgent ? { activeAgent: agent, selectedAgent: agent, pendingSwitch: null, switching: false, target, worktreeId, switchTo: switchAgent } : null,
              worktreeId, sessionId: scope, runtimeEnvironmentId: environmentId ?? null,
              ...(remote ? { runtime: 'remote', sessionPending: true } : { runtime: 'local', attachmentStagingScope: scope }),
            },
          }), slot)))
      }
      const onInput = () => onDraftChange?.(text())
      host.addEventListener('input', onInput)
      const root = createRoot(host)
      const ready = onReady
      onReady = () => {
        if (initialText && !text().trim()) parts.setDraft(read().scope, { text: initialText }, 'immediate')
        ready?.()
      }
      root.render(h(Boundary, { onFail: (error) => { console.error('[UIRuntime] composer:', error); onFail?.(error) } }, h(parts.TooltipProvider, null, h(Shell))))
      return {
        update() { rendered++; for (const fn of listeners) fn() },
        focus() { composerRef.current?.focus?.() },
        text,
        // 文字も添付もないか（添付は純正の一覧で見る）
        isEmpty: () => !text().trim() && !slot.querySelector('[data-native-chat-composer-attachments]'),
        unmount() { host.removeEventListener('input', onInput); root.unmount() },
      }
    }
    return { missing, optionsFor, mount }
  }
  // files は { composer, appearance, drop }（どれも必要になるまで読み込まれないので、ワーカーが assets から名前を探す）
  async function loadChatComposer(invokeWorker) {
    const hrefs = preloadedUrls()
    const anchor = hrefs.find((url) => {
      try { return /\/client-[\w$-]+\.js$/.test(new URL(url).pathname) } catch { return false }
    })
    if (!anchor) return { missing: ['client'] }
    const reply = await invokeWorker({ op: 'resolve-chat-composer' })
    const valid = (name, pattern) => typeof name === 'string' && pattern.test(name)
    if (!reply?.ok || !valid(reply.files?.composer, /^NativeChatComposer-[\w$-]+\.js$/) ||
        !valid(reply.files?.appearance, /^use-native-chat-store-appearance-style-[\w$-]+\.js$/) ||
        !valid(reply.files?.drop, /^use-native-chat-picker-state-[\w$-]+\.js$/)) return { missing: ['files'] }
    const load = (name) => importPreloadedChunk(new URL('./' + name, anchor).href)
    const [clients, optionsModules, composerModule, appearanceModule, dropModule] = await Promise.all([
      importPreloadedBy(hrefs, /\/client-[\w$-]+\.js$/, true),
      importPreloadedBy(hrefs, /\/structured-agent-session-launch-create-message-[\w$-]+\.js$/, true),
      load(reply.files.composer), load(reply.files.appearance), load(reply.files.drop),
    ])
    return createChatComposer({ clients, composerModule, optionsModules, appearanceModule, dropModule })
  }
