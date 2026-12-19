function insertOrdered(container, host, priority, id, anchorFn) {
  host.dataset.uirPriority = String(priority)
  const siblings = [...container.querySelectorAll(':scope > [data-uir-slot-id]')]
  const before = siblings.find((el) => {
    const p = Number(el.dataset.uirPriority ?? 50)
    if (p !== priority) return p > priority
    return String(el.dataset.uirSlotId || '').localeCompare(id) > 0
  })
  if (before) {
    container.insertBefore(host, before)
  } else if (typeof anchorFn === 'function') {
    anchorFn(container, host)
  } else {
    container.appendChild(host)
  }
}

function resolveSlotTargets(slotName, frameCache = null) {
  if (frameCache?.targetsBySlot.has(slotName)) {
    return frameCache.targetsBySlot.get(slotName)
  }
  const cacheAndReturn = (out) => {
    if (frameCache) frameCache.targetsBySlot.set(slotName, out)
    return out
  }

  if (slotName === 'statusBar') {
    const bar = document.querySelector('[data-orca-status-bar]')
    if (!bar) return cacheAndReturn([])
    const anchor = [...bar.querySelectorAll('[data-usage-trigger]')]
      .find(el => !el.closest('[data-uir-slot-id]'))
    const container = anchor?.parentElement || bar
    return cacheAndReturn([{
      scope: bar,
      ctx: { bar, anchor },
      mount(host, entry) {
        const peers = [...container.children].filter(el => el !== host && el.dataset.uirSlot === 'statusBar')
        const prev = peers.filter(el => Number(el.dataset.uirPriority) < entry.priority ||
          (Number(el.dataset.uirPriority) === entry.priority && el.dataset.uirSlotId.localeCompare(entry.id) < 0)).at(-1)
        host.dataset.uirPriority = String(entry.priority)
        const after = prev || anchor
        if (after) {
          if (after.nextElementSibling !== host) after.after(host)
        } else if (peers.length && host.nextElementSibling !== peers[0]) {
          container.insertBefore(host, peers[0])
        } else if (host.parentElement !== container) container.appendChild(host)
      },
    }])
  }

  if (slotName === 'composer.left' || slotName === 'composer.right') {
    return cacheAndReturn(getComposers(frameCache).map((comp) => ({
      scope: comp.root,
      ctx: comp,
      mount(host, entry) {
        if (slotName === 'composer.left') {
          const permSlot = comp.root.querySelector('.native-chat-composer-card [data-composer-control="permissions"]')
          if (permSlot && permSlot.querySelectorAll(':scope > :not([data-uir-slot-id])').length === 0) {
            insertOrdered(permSlot, host, entry.priority, entry.id)
            return
          }
          const attachSlot = comp.root.querySelector('.native-chat-composer-card [data-composer-control="attach"]')
          if (attachSlot && attachSlot.parentElement) {
            insertOrdered(attachSlot.parentElement, host, entry.priority, entry.id, (_c, h) => attachSlot.insertAdjacentElement('afterend', h))
            return
          }
          const firstBtn = comp.toolbar.querySelector('button:not([data-uir-slot-id] button)')
          if (firstBtn && firstBtn.parentElement) {
            insertOrdered(firstBtn.parentElement, host, entry.priority, entry.id, (_c, h) => firstBtn.insertAdjacentElement('afterend', h))
          } else {
            insertOrdered(comp.toolbar, host, entry.priority, entry.id, (c, h) => c.prepend(h))
          }
        } else {
          const sendBtn = comp.toolbar.querySelector('button[type="submit"], button[aria-label*="Send"], button[aria-label*="送信"]')
          insertOrdered(comp.toolbar, host, entry.priority, entry.id, (c, h) => {
            if (sendBtn && sendBtn.parentElement === c) c.insertBefore(h, sendBtn)
            else c.appendChild(h)
          })
        }
      },
    })))
  }

  if (slotName === 'composer.overlay') {
    const out = []
    const roots = frameCache ? frameCache.getChatRoots() : document.querySelectorAll('[data-native-chat-root]')
    for (const root of roots) {
      const textarea = root.querySelector('[data-native-chat-prompt-editor], textarea, [contenteditable="true"]')
      const wrapper = textarea?.parentElement
      if (!wrapper) continue
      const meta = frameCache ? frameCache.getChatMeta(root) : extractChatMeta(root)
      out.push({
        scope: wrapper,
        ctx: { ...meta, textarea, wrapper },
        mount(host, entry) {
          host.classList.add('uir-slot-overlay')
          insertOrdered(wrapper, host, entry.priority, entry.id)
        },
      })
    }
    return cacheAndReturn(out)
  }

  if (slotName === 'message.actions') {
    const out = []
    const seen = new Set()
    const candidates = [
      ...document.querySelectorAll('[data-native-chat-reply-actions]'),
      ...[...document.querySelectorAll('button')].filter((b) => b.querySelector('svg.lucide-copy')).map((b) => b.parentElement),
    ].filter(Boolean)
    for (const bar of candidates) {
      if (seen.has(bar)) continue
      seen.add(bar)
      const msgEl = bar.closest('[data-native-chat-message-id], [data-message-id], [data-role], article') || bar.parentElement
      out.push({
        scope: bar,
        ctx: { actionBar: bar, messageEl: msgEl },
        mount(host, entry) {
          insertOrdered(bar, host, entry.priority, entry.id)
        },
      })
    }
    return cacheAndReturn(out)
  }

  if (slotName === 'sidebar.top') {
    const out = []
    const listEl = document.querySelector('[data-compact-agent-list]')
    const sidebar = document.querySelector('[data-sidebar], aside') || listEl?.parentElement
    if (sidebar) {
      out.push({
        scope: sidebar,
        ctx: { sidebarEl: sidebar },
        mount(host, entry) {
          host.classList.add('uir-slot-block')
          insertOrdered(sidebar, host, entry.priority, entry.id, (c, h) => c.prepend(h))
        },
      })
    }
    return cacheAndReturn(out)
  }

  if (slotName === 'sidebar.list') {
    const out = []
    const lists = document.querySelectorAll('[data-compact-agent-list]')
    for (const listEl of lists) {
      out.push({
        scope: listEl,
        ctx: { listEl },
        mount(host, entry) {
          host.classList.add('uir-slot-block')
          insertOrdered(listEl, host, entry.priority, entry.id)
        },
      })
    }
    return cacheAndReturn(out)
  }

  if (slotName === 'settings.pluginPage') {
    const out = []
    const shell = document.querySelector('.settings-view-shell')
    if (shell) {
      const container = shell.querySelector('[data-plugin-settings], [data-stacked]')?.parentElement || shell
      const headingText = (shell.querySelector('h1, h2, h3')?.textContent || '').trim()
      const pluginIdAttr = shell.getAttribute('data-plugin-id') || shell.querySelector('[data-plugin-id]')?.getAttribute('data-plugin-id') || null
      out.push({
        scope: container,
        ctx: { shellEl: shell, containerEl: container, headingText, pluginId: pluginIdAttr },
        mount(host, entry) {
          host.classList.add('uir-slot-block')
          insertOrdered(container, host, entry.priority, entry.id)
        },
      })
    }
    return cacheAndReturn(out)
  }

  return cacheAndReturn([])
}

function unmountSlotEntry(entryId) {
  const entry = slotEntries.get(entryId)
  const hosts = mountedSlotHosts.get(entryId)
  if (hosts) {
    for (const rec of hosts) {
      try { entry?.unmount?.(rec.node, rec.ctx) } catch {}
      try { rec.host.remove() } catch {}
    }
    hosts.clear()
    mountedSlotHosts.delete(entryId)
  }
  for (const el of document.querySelectorAll(`[data-uir-slot-id="${escapeAttr(entryId)}"]`)) {
    try { el.remove() } catch {}
  }
}

cleanupFns.push(() => {
  for (const id of [...slotEntries.keys()]) unmountSlotEntry(id)
  slotEntries.clear()
  mountedSlotHosts.clear()
})

function syncSlots(frameCache = createFrameCache()) {
  const entries = [...slotEntries.values()].sort((a, b) => (a.priority - b.priority) || a.id.localeCompare(b.id))
  for (const entry of entries) {
    const targets = resolveSlotTargets(entry.slot, frameCache)
    let hosts = mountedSlotHosts.get(entry.id)
    if (!hosts) { hosts = new Set(); mountedSlotHosts.set(entry.id, hosts) }

    for (const rec of [...hosts]) {
      if (!rec.host.isConnected) {
        try { entry.unmount?.(rec.node, rec.ctx) } catch {}
        hosts.delete(rec)
      }
    }

    for (const target of targets) {
      const existing = target.scope.querySelector(`[data-uir-slot-id="${escapeAttr(entry.id)}"]`)
      const ok = !entry.match || Boolean(entry.match(target.ctx))
      if (!ok) {
        if (existing) {
          for (const rec of [...hosts]) {
            if (rec.host === existing) {
              try { entry.unmount?.(rec.node, rec.ctx) } catch {}
              hosts.delete(rec)
            }
          }
          existing.remove()
        }
        continue
      }
      if (existing) {
        if (entry.slot === 'statusBar') target.mount(existing, entry)
        continue
      }
      let node = null
      try { node = entry.render(target.ctx) } catch (e) { console.error(`[UIRuntime] slot render failed (${entry.id}):`, e); continue }
      if (!node) continue
      const host = document.createElement('div')
      host.className = 'uir-slot-item'
      host.dataset.uirSlotId = entry.id
      host.dataset.uirSlot = entry.slot
      host.appendChild(node)
      target.mount(host, entry)
      hosts.add({ host, node, ctx: target.ctx })
    }
  }
}
