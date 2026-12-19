function openDialog({ title = '', body = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, input = null }) {
  return new Promise((resolve) => {
    closePopover()
    const prevFocus = document.activeElement
    const backdrop = document.createElement('div')
    backdrop.className = 'uir-dialog-backdrop'
    backdrop.setAttribute('role', 'presentation')

    const dialog = document.createElement('div')
    dialog.className = 'uir-dialog'
    dialog.setAttribute('role', danger && !input ? 'alertdialog' : 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    if (title) dialog.setAttribute('aria-label', title)

    if (title) {
      const h = document.createElement('div')
      h.className = 'uir-dialog-title'
      h.textContent = title
      dialog.appendChild(h)
    }
    if (body) {
      const p = document.createElement('div')
      p.className = 'uir-dialog-body'
      p.textContent = body
      dialog.appendChild(p)
    }

    let inputEl = null
    if (input) {
      inputEl = document.createElement('input')
      inputEl.type = 'text'
      inputEl.className = 'uir-input'
      inputEl.value = input.defaultValue ?? ''
      if (input.placeholder) inputEl.placeholder = input.placeholder
      dialog.appendChild(inputEl)
    }

    const actions = document.createElement('div')
    actions.className = 'uir-dialog-actions'
    const cancelBtn = document.createElement('button')
    cancelBtn.type = 'button'
    cancelBtn.className = 'uir-btn uir-dialog-cancel'
    cancelBtn.textContent = cancelLabel

    const okBtn = document.createElement('button')
    okBtn.type = 'button'
    okBtn.className = danger ? 'uir-btn uir-dialog-confirm uir-btn-danger' : 'uir-btn uir-dialog-confirm uir-btn-primary'
    okBtn.textContent = confirmLabel

    actions.appendChild(cancelBtn)
    actions.appendChild(okBtn)
    dialog.appendChild(actions)
    backdrop.appendChild(dialog)
    document.body.appendChild(backdrop)

    let settled = false
    const abort = () => finish(input ? null : false)
    const finish = (val) => {
      if (settled) return
      settled = true
      openDialogs.delete(abort)
      document.removeEventListener('keydown', onKey, true)
      backdrop.remove()
      try { prevFocus?.focus?.() } catch {}
      resolve(val)
    }
    const onKey = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); finish(input ? null : false) }
      else if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229 && inputEl && document.activeElement === inputEl) { ev.preventDefault(); finish(inputEl.value) }
    }
    openDialogs.add(abort)
    document.addEventListener('keydown', onKey, true)
    backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) finish(input ? null : false) })
    cancelBtn.addEventListener('click', () => finish(input ? null : false))
    okBtn.addEventListener('click', () => finish(input ? inputEl.value : true))

    if (inputEl) { inputEl.focus?.(); inputEl.select?.() }
    else (danger ? cancelBtn : okBtn).focus?.()
  })
}
cleanupFns.push(() => {
  for (const abort of [...openDialogs]) {
    try { abort() } catch {}
  }
  openDialogs.clear()
})

// --- Settings Page Form Builders ---
const settingsUi = {
  createRow({ label = '', description = '', control = null }) {
    const row = document.createElement('div')
    row.className = 'uir-settings-row'
    const meta = document.createElement('div')
    meta.className = 'uir-settings-meta'
    if (label) { const l = document.createElement('div'); l.className = 'uir-settings-label'; l.textContent = label; meta.appendChild(l) }
    if (description) { const d = document.createElement('div'); d.className = 'uir-settings-desc'; d.textContent = description; meta.appendChild(d) }
    row.appendChild(meta)
    if (control) {
      const ctrlWrap = document.createElement('div')
      ctrlWrap.className = 'uir-settings-control'
      ctrlWrap.appendChild(control)
      row.appendChild(ctrlWrap)
    }
    return row
  },
  createSelect({ className = '', options = [], value = '', ariaLabel = '', onChange }) {
    const sel = document.createElement('select')
    sel.className = ['uir-select', className].filter(Boolean).join(' ')
    if (ariaLabel) sel.setAttribute('aria-label', ariaLabel)
    for (const opt of options) {
      const o = document.createElement('option')
      o.value = opt.value
      o.textContent = opt.label ?? opt.value
      if (opt.value === value) o.selected = true
      sel.appendChild(o)
    }
    if (onChange) sel.addEventListener('change', () => onChange(sel.value))
    return sel
  },
  createToggle({ checked = false, ariaLabel = '', onChange }) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'uir-toggle'
    btn.setAttribute('role', 'switch')
    btn.setAttribute('aria-checked', checked ? 'true' : 'false')
    if (ariaLabel) btn.setAttribute('aria-label', ariaLabel)
    let state = Boolean(checked)
    btn.addEventListener('click', () => {
      state = !state
      btn.setAttribute('aria-checked', state ? 'true' : 'false')
      onChange?.(state)
    })
    return btn
  },
}
