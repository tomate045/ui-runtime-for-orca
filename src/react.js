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
