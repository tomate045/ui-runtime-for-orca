function formatResetCountdown(iso) {
  if (!iso) return ''
  const ms = Date.parse(iso) - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const totalMin = Math.max(1, Math.round(ms / 60000))
  const days = Math.floor(totalMin / 1440)
  const hours = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60
  if (days > 0) return hours > 0 ? `${days}d${hours}h` : `${days}d`
  if (hours > 0) return mins > 0 ? `${hours}h${mins}m` : `${hours}h`
  return `${mins}m`
}

// Orca StatusBar provider row: icon, optional meter, windows, extras, warning.
// Read current host props, avoiding stale alternate fibers and localized text.
function readUsageDisplay(trigger) {
  for (const host of trigger.querySelectorAll?.('span.inline-flex') || []) {
    const parts = fiberPropsOf(host)?.children
    if (!Array.isArray(parts) || !parts[0]?.props?.provider) continue
    const body = parts[2]
    const mode = body?.props?.display ?? body?.[0]?.props?.children?.[1]?.props?.display
    if (mode === 'used' || mode === 'remaining') return mode
  }
  return /残り|\bRemaining\b/i.test(trigger.textContent || '') ? 'remaining' : 'used'
}

function readUsageRows(trigger) {
  const rows = []
  for (const host of trigger.querySelectorAll('span.inline-flex')) {
    const parts = fiberPropsOf(host)?.children
    if (!Array.isArray(parts) || parts.length !== 5 || !parts[0]?.props?.provider) continue
    const body = parts[2]
    const windows = []
    const add = (key, w, display, group = '') => {
      if (!Number.isFinite(w?.usedPercent) || !['used', 'remaining'].includes(display)) return false
      const usedPercent = Math.max(0, Math.min(100, w.usedPercent))
      const reset = w.resetsAt
      const resetAt = Number.isFinite(reset) ? new Date(reset < 1e11 ? reset * 1000 : reset).toJSON() : reset
      const item = { key, display, usedPercent, percent: Math.round(display === 'used' ? usedPercent : 100 - usedPercent), resetAt }
      if (group) item.group = group
      windows.push(item)
      return true
    }
    if (Array.isArray(body)) {
      if (!body.every(fragment => {
        const p = fragment?.props?.children?.[1]?.props
        if (!p || !fragment.key) return false
        const key = ['headline', 'fallback'].includes(fragment.key) ? p.label : fragment.key
        return add(key || '', p.w, p.display)
      })) continue
    } else if (Array.isArray(body?.props?.visibleBuckets)) {
      const { visibleBuckets, display } = body.props
      const groups = new Map()
      for (const b of visibleBuckets) {
        const g = typeof b?.group === 'string' ? b.group : ''
        if (!groups.has(g)) groups.set(g, [])
        groups.get(g).push(b)
      }
      let ok = true
      for (const [group, list] of groups) {
        list.sort((a, b) => (a?.windowMinutes ?? 0) - (b?.windowMinutes ?? 0))
        for (const b of list) {
          const m = Number(b?.windowMinutes)
          const key = m === 300 ? 'session'
            : m === 10080 ? 'weekly'
            : m >= 40000 ? 'monthly'
            : Number.isFinite(m) && m > 0 ? (m % 1440 === 0 ? `${m / 1440}d` : m % 60 === 0 ? `${m / 60}h` : `${m}m`)
            : ''
          if (!add(key, b, display, group)) { ok = false; break }
        }
        if (!ok) break
      }
      if (!ok) continue
    } else {
      continue
    }
    if (!windows.length) continue
    const nodes = [...host.children].filter(el => !el.hasAttribute('data-uir-replacement'))
    const end = nodes.length - (parts[4] ? 1 : 0) - (parts[3] ? 2 : 0)
    if (end > 1) rows.push({ host, sources: nodes.slice(1, end), windows })
  }
  return rows
}

function usageMeter({ percent, className = '', fillClass = '', tone = '' }) {
  const track = document.createElement('span')
  track.className = ('uir-usage-track ' + className).trim()
  track.setAttribute('aria-hidden', 'true')
  const fill = document.createElement('i')
  fill.className = ('uir-usage-fill ' + fillClass).trim()
  if (tone) fill.dataset.tone = tone
  fill.style.width = Math.min(100, Math.max(0, Number(percent) || 0)) + '%'
  track.appendChild(fill)
  return track
}

function usageChip({ label, percent, usedPercent = percent, resetAt, countdown = formatResetCountdown(resetAt),
  warning = 80, critical = 95, classes = {} }) {
  const value = Math.min(100, Math.max(0, Number(percent) || 0))
  const level = usedPercent >= critical ? 'bad' : usedPercent >= warning ? 'warn' : ''
  const span = (part, text, extra = '') => {
    const el = document.createElement('span')
    el.className = ['uir-usage-' + part, classes[part], extra].filter(Boolean).join(' ')
    if (text != null) el.textContent = text
    return el
  }
  const row = span('chip')
  row.appendChild(span('label', label))
  row.appendChild(usageMeter({ percent: value, className: [classes.track, level].filter(Boolean).join(' ') }))
  row.appendChild(span('value', value + '%', level))
  if (countdown) row.appendChild(span('time', countdown))
  return row
}
