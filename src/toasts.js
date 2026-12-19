function isJa(preferred) {
  const lang = preferred || getStore()?.getState()?.settings?.uiLanguage || document.documentElement?.lang
  const code = String(lang || '').trim().toLowerCase()
  if (code && !['auto','default','system'].includes(code)) return /(?:^|[/:_-])ja(?:[-_]|$)/.test(code)
  return /^ja/i.test(document.documentElement?.lang || navigator.language || 'ja')
}

function showToast({ key = '', title = '', body = '', kind = 'info', autoCloseMs = 4000, action = null, actions = null,
  classPrefix = 'uir', compact = false, closeLabel = '', exitVariable, dedupe = false }) {
  if (key && classPrefix !== 'uir') key = classPrefix + ':' + key
  const cls = classPrefix + '-toast'
  if (dedupe && key && toastsByKey.has(key)) return
  let stack = document.querySelector('.' + cls + 's')
  if (!stack) {
    stack = document.createElement('div')
    stack.className = cls + 's'
    document.body.appendChild(stack)
  }
  let rec = null
  const removeEl = (el) => {
    if (rec) {
      clearTimeout(rec.timer)
      activeToasts.delete(rec)
    }
    if (key && toastsByKey.get(key)?.el === el) toastsByKey.delete(key)
    const done = () => { if (!stack.firstElementChild) stack.remove() }
    if (exitVariable) dismiss(el, done, exitVariable)
    else { el.remove(); done() }
  }

  let el = null
  if (key && toastsByKey.has(key)) {
    const prev = toastsByKey.get(key)
    clearTimeout(prev.timer)
    activeToasts.delete(prev)
    el = document.createElement("div")
    prev.el.remove()
    stack.appendChild(el)
  } else {
    el = document.createElement('div')
    stack.appendChild(el)
  }

  el.className = cls + ' ' + cls + '-' + kind + (compact ? ' ' + cls + '-compact' : '')
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status')
  if (key) el.dataset.uirToastKey = key

  const t = document.createElement('div')
  t.className = cls + '-title'
  t.textContent = title
  el.appendChild(t)

  if (body) {
    const b = document.createElement('div')
    b.className = cls + '-body'
    b.textContent = body
    el.appendChild(b)
  }

  const actionList = []
  if (action && action.label) actionList.push(action)
  if (Array.isArray(actions)) {
    for (const a of actions) {
      if (a && a.label) actionList.push(a)
    }
  }
  if (closeLabel && (!compact || actionList.length)) actionList.unshift({ label: closeLabel })
  if (actionList.length > 0) {
    const wrap = actionList.length > 1 || closeLabel ? document.createElement('div') : el
    if (wrap !== el) {
      wrap.className = cls + '-actions'
      el.appendChild(wrap)
    }
    for (const item of actionList) {
      const actBtn = document.createElement('button')
      actBtn.type = 'button'
      actBtn.className = cls + '-action'
      actBtn.textContent = item.label
      if (item.primary) actBtn.dataset.primary = ''
      actBtn.addEventListener('click', async () => {
        actBtn.disabled = true
        clearTimeout(timer)
        try {
          const result = item.onClick?.()
          if (result?.then) await result
          removeEl(el)
        } catch { actBtn.disabled = false }
      })
      wrap.appendChild(actBtn)
    }
  }

  let timer = null
  rec = { el, stack, timer: null, key }
  if (autoCloseMs > 0) timer = setTimeout(() => removeEl(el), autoCloseMs)
  rec.timer = timer
  activeToasts.add(rec)
  if (key) toastsByKey.set(key, rec)
  return { close: () => { clearTimeout(timer); removeEl(el) } }
}
cleanupFns.push(() => {
  for (const rec of [...activeToasts]) {
    clearTimeout(rec.timer)
    try { rec.el.remove() } catch {}
    try { if (!rec.stack.firstElementChild) rec.stack.remove() } catch {}
  }
  activeToasts.clear()
  toastsByKey.clear()
})
