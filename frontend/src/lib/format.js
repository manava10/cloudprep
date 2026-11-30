export const LETTERS = 'ABCDEFGH'

export function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** 5400 -> "1:30:00", 75 -> "1:15" */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`
}

/** 3725 -> "1 h 2 min" */
export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h) return `${h} h ${m} min`
  if (m) return `${m} min`
  return `${s} s`
}

/** Short form for per-question times: 45 -> "45s", 95 -> "1m 35s" */
export function formatShortDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0))
  const m = Math.floor(s / 60)
  const sec = s % 60
  if (!m) return `${sec}s`
  return sec ? `${m}m ${sec}s` : `${m}m`
}

export function levelLabel(level) {
  if (!level) return ''
  return level.charAt(0) + level.slice(1).toLowerCase()
}

export function choose(n) {
  const words = ['', 'one', 'TWO', 'THREE', 'FOUR', 'FIVE']
  return `Choose ${words[n] || n}`
}

/** Removes a trailing "(Choose TWO.)" / "(Select TWO.)" so the UI can show its own label once. */
export function stripChooseHint(text) {
  return (text || '').replace(/\s*\((choose|select)\s+\w+\.?\)\s*$/i, '')
}

/** 60.775 -> "60.8%", null -> "–" */
export function pct(v) {
  if (v == null || Number.isNaN(Number(v))) return '–'
  return `${Math.round(Number(v) * 10) / 10}%`
}
