function closePopover(restore = false) {
  if (!openPopover) return
  const { menu, trigger, onClose, context, exit } = openPopover
  openPopover = null
  if (exit) {
    menu.inert = true
    try {
      const animation = exit(menu)
      if (animation) animation.finished.then(() => menu.remove(), () => menu.remove())
      else menu.remove()
    } catch { menu.remove() }
  } else menu.remove()
  if (!context) trigger?.setAttribute('aria-expanded', 'false')
  onClose?.()
  if (restore && trigger?.isConnected) {
    if (context && trigger.tabIndex < 0 && !trigger.hasAttribute('tabindex')) trigger.tabIndex = -1
    trigger.focus?.({ preventScroll: true })
  }
}

const onPointerDown = (ev) => {
  if (!openPopover) return
  const { menu, trigger, context } = openPopover
  if (menu.contains(ev.target)) return
  if ((!context || trigger?.tagName === 'BUTTON') && trigger?.contains(ev.target)) return
  closePopover()
}
const onKeyDown = (ev) => {
  if (!openPopover) return
  const { context, menu } = openPopover
  if (ev.key === 'Escape' || (context && ev.key === 'Tab')) {
    ev.preventDefault(); ev.stopPropagation()
    closePopover(true)
  } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
    if (context && !menu.contains(ev.target)) return
    if (context) ev.stopPropagation()
    const items = [...menu.querySelectorAll(context ? '[role="menuitem"]' : '.uir-menu-item')].filter(item => !item.disabled)
    if (items.length === 0) return
    ev.preventDefault()
    const cur = items.indexOf(document.activeElement)
    let next = 0
    if (ev.key === 'ArrowDown') next = (cur + 1) % items.length
    else if (ev.key === 'ArrowUp') next = cur < 0 ? items.length - 1 : (cur - 1 + items.length) % items.length
    else if (ev.key === 'End') next = items.length - 1
    items[next].focus?.()
  }
}
const onBlur = () => { if (openPopover?.context) closePopover() }
window.addEventListener?.('blur', onBlur)
cleanupFns.push(() => window.removeEventListener?.('blur', onBlur))
const onResize = () => openPopover?.reposition()
window.addEventListener?.('resize', onResize)
document.addEventListener('pointerdown', onPointerDown, true)
document.addEventListener('keydown', onKeyDown, true)
cleanupFns.push(() => {
  closePopover()
  window.removeEventListener?.('resize', onResize)
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onKeyDown, true)
})

function openContextMenu({ x, y, groups, menu = document.createElement('div'),
  trigger = document.activeElement, separatorClass = 'uir-menu-separator', onClose, exit }) {
  closePopover()
  menu.classList.add('uir-menu', 'uir-context')
  menu.setAttribute('role', 'menu')
  for (const group of groups) {
    if (!group.length) continue
    if (menu.childElementCount) {
      const sep = document.createElement('div')
      sep.className = separatorClass === 'uir-menu-separator' ? 'uir-menu-separator' : `uir-menu-separator ${separatorClass}`
      sep.setAttribute('role', 'separator')
      menu.appendChild(sep)
    }
    for (const item of group) {
      if (item.nodeType === 1) {
        if (item.tagName === 'BUTTON' && item.getAttribute('role') === 'menuitem') item.classList.add('uir-menu-item')
        menu.appendChild(item)
        continue
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'uir-menu-item' + (item.danger ? ' uir-danger' : '')
      button.setAttribute('role', 'menuitem')
      button.textContent = item.label
      button.disabled = Boolean(item.disabled)
      button.addEventListener('click', () => { close(true); item.onSelect?.() })
      menu.appendChild(button)
    }
  }
  if (!menu.childElementCount) return null
  const close = restore => { if (openPopover?.menu === menu) closePopover(restore) }
  const reposition = () => {
    menu.style.left = Math.max(4, Math.min(x, window.innerWidth - menu.offsetWidth - 4)) + 'px'
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4)) + 'px'
  }
  document.body.appendChild(menu)
  openPopover = { menu, trigger, context: true, onClose, exit, reposition }
  reposition()
  menu.querySelector('button:not(:disabled)')?.focus()
  return { el: menu, close, reposition }
}

function openPopoverMenu({ trigger, ariaLabel = 'Menu', items = [], note = '', side = 'top', align = 'start', onClose } = {}) {
  if (!trigger) return
  if (openPopover?.trigger === trigger) { closePopover(); return }
  closePopover()
  const menu = document.createElement('div')
  menu.className = 'uir-menu'
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', ariaLabel)

  for (const item of items) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'uir-menu-item'
    btn.setAttribute('role', item.checked !== undefined ? 'menuitemradio' : 'menuitem')
    if (item.checked !== undefined) btn.setAttribute('aria-checked', item.checked ? 'true' : 'false')
    if (item.disabled) btn.disabled = true
    btn.innerHTML =
      `<span class="uir-menu-check">${item.checked ? ICONS.Check : ''}</span>` +
      `<div class="uir-menu-body">` +
      `<span class="uir-menu-title${item.warning ? ' uir-warning text-status-warning' : ''}">${item.icon && Object.hasOwn(ICONS, item.icon) ? ICONS[item.icon] : ''}<span>${escapeHtml(item.label)}</span></span>` +
      (item.description ? `<div class="uir-menu-desc">${escapeHtml(item.description)}</div>` : '') +
      `</div>`
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation()
      if (item.disabled) return
      closePopover()
      item.onSelect?.()
    })
    menu.appendChild(btn)
  }
  if (note) {
    const n = document.createElement('div')
    n.className = 'uir-menu-note'
    n.textContent = note
    menu.appendChild(n)
  }

  document.body.appendChild(menu)
  const reposition = () => positionPopover(menu, trigger, { side, align })
  reposition()
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'true')
  openPopover = { menu, trigger, onClose, reposition }
}

function positionPopover(el, trigger, { side = 'top', align = 'start', sideOffset = 6 } = {}) {
  const tr = trigger.getBoundingClientRect()
  const mr = el.getBoundingClientRect()
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 720
  const rawLeft = align === 'end' ? (tr.right - mr.width) : tr.left
  const left = Math.max(8, Math.min(rawLeft, vw - mr.width - 8))
  const above = tr.top - sideOffset - 8
  const below = vh - tr.bottom - sideOffset - 8
  const useTop = side === 'bottom'
    ? below < mr.height && above > below
    : above >= mr.height || above > below
  const rawTop = useTop ? tr.top - mr.height - sideOffset : tr.bottom + sideOffset
  const top = Math.max(8, Math.min(rawTop, vh - mr.height - 8))
  el.style.left = `${left}px`
  el.style.top = `${top}px`
  el.dataset.placement = useTop ? 'top' : 'bottom'
}

function openPopoverPanel({ trigger, ariaLabel = 'Popover', content = null, className = '', variant = 'floating', side = 'top', align = 'start', sideOffset = 8, onClose, exit } = {}) {
  if (!trigger) return null
  if (openPopover?.trigger === trigger) { closePopover(); return null }
  closePopover()
  const panel = document.createElement('div')
  const surface = variant === 'picker' ? 'uir-picker' : variant === 'panel' ? 'uir-panel' : ''
  panel.className = ['uir-popover', surface, className].filter(Boolean).join(' ')
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', ariaLabel)
  if (typeof content === 'function') {
    content(panel)
  } else if (content && typeof content === 'object' && 'nodeType' in content) {
    panel.appendChild(content)
  } else if (typeof content === 'string') {
    panel.textContent = content
  }
  document.body.appendChild(panel)
  const reposition = () => {
    if (openPopover?.menu === panel) positionPopover(panel, trigger, { side, align, sideOffset })
  }
  positionPopover(panel, trigger, { side, align, sideOffset })
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-expanded', 'true')
  openPopover = { menu: panel, trigger, onClose, reposition, exit }
  return {
    el: panel,
    reposition,
    isOpen: () => openPopover?.menu === panel,
    close: () => { if (openPopover?.menu === panel) closePopover() },
  }
}

function createPopoverMenu(opts) {
  const { trigger } = opts
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'false')
  const handler = (ev) => {
    ev.stopPropagation()
    const resolved = typeof opts.getOptions === 'function' ? { ...opts, ...opts.getOptions() } : opts
    openPopoverMenu(resolved)
  }
  trigger.addEventListener('click', handler)
  return () => {
    trigger.removeEventListener('click', handler)
    if (openPopover?.trigger === trigger) closePopover()
  }
}

const exitAnimation = (el, variable = '--uir-dur-quick') => {
  if (!el.isConnected || !el.animate) return null
  const style = getComputedStyle(el)
  const duration = parseFloat(style.getPropertyValue(variable))
  return duration > 0 ? el.animate([{ opacity: style.opacity }, { opacity: 0 }],
    { duration, easing: 'ease-out', fill: 'forwards' }) : null
}
const dismiss = (el, after, variable) => {
  el.inert = true
  const remove = () => { el.remove(); after?.() }
  const animation = exitAnimation(el, variable)
  if (animation) animation.finished.then(remove, remove)
  else remove()
}
