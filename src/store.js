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
