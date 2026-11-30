/*
 * Client-side Study Studio store persisted in localStorage.
 * Stores bookmarked questions, auto-captured missed questions from score reports,
 * flashcard mastery status, daily study activity log (for streak/heatmap),
 * target exam date, and per-attempt scratchpad notes.
 */

const PREFIX = 'cloudprep.study'

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val))
  } catch {
    /* ignore quota errors */
  }
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Normalize a question from Results or TestRunner into a clean SavedQuestion card. */
export function normalizeSavedQuestion(q, meta = {}) {
  const correctTexts = (q.options || [])
    .filter((o) => o.correct || (q.correctOptionIds || []).includes(o.id))
    .map((o) => o.text)
  return {
    id: `q-${q.questionId || q.id}`,
    questionId: q.questionId || q.id,
    domain: q.domain || 'General',
    difficulty: q.difficulty || null,
    text: q.text,
    correctAnswers: correctTexts,
    explanation: q.explanation || '',
    services: q.services || [],
    referenceUrl: q.referenceUrl || null,
    source: meta.source || 'bookmark', // 'bookmark' | 'mistake'
    certificationCode: meta.certificationCode || null,
    savedAt: new Date().toISOString(),
  }
}

export function getSavedQuestions() {
  return readJson(`${PREFIX}.saved`, [])
}

export function isQuestionBookmarked(questionId) {
  const id = `q-${questionId}`
  return getSavedQuestions().some((x) => x.id === id && x.bookmarked)
}

export function toggleBookmarkQuestion(q, meta = {}) {
  const list = getSavedQuestions()
  const id = `q-${q.questionId || q.id}`
  const existing = list.find((x) => x.id === id)
  let next
  let nowBookmarked
  if (existing) {
    nowBookmarked = !existing.bookmarked
    if (!nowBookmarked && !existing.mistake) {
      next = list.filter((x) => x.id !== id)
    } else {
      next = list.map((x) => (x.id === id ? { ...x, bookmarked: nowBookmarked, savedAt: new Date().toISOString() } : x))
    }
  } else {
    nowBookmarked = true
    next = [{ ...normalizeSavedQuestion(q, meta), bookmarked: true, mistake: false }, ...list].slice(0, 200)
  }
  writeJson(`${PREFIX}.saved`, next)
  return nowBookmarked
}

/** Automatically records missed questions from a score report into the user's Mistakes Bank. */
export function recordMissedQuestions(questions, meta = {}) {
  if (!questions?.length) return 0
  const missed = questions.filter((q) => !q.correct)
  if (!missed.length) return 0
  const list = getSavedQuestions()
  const byId = new Map(list.map((x) => [x.id, x]))
  let added = 0
  for (const q of missed) {
    const id = `q-${q.questionId}`
    const prev = byId.get(id)
    if (prev) {
      byId.set(id, { ...prev, ...normalizeSavedQuestion(q, meta), mistake: true, bookmarked: Boolean(prev.bookmarked) })
    } else {
      byId.set(id, { ...normalizeSavedQuestion(q, meta), mistake: true, bookmarked: false })
      added++
    }
  }
  writeJson(`${PREFIX}.saved`, [...byId.values()].slice(0, 200))
  return added
}

export function removeSavedQuestion(id) {
  const next = getSavedQuestions().filter((x) => x.id !== id)
  writeJson(`${PREFIX}.saved`, next)
  return next
}

/* ---------------------------------------------------------------- flashcard mastery */

export function getMasteryMap() {
  return readJson(`${PREFIX}.mastery`, {})
}

export function setCardMastery(cardId, status) {
  // status: 'mastered' | 'learning'
  const map = getMasteryMap()
  const next = { ...map, [cardId]: { status, updatedAt: new Date().toISOString() } }
  writeJson(`${PREFIX}.mastery`, next)
  logStudyActivity(1)
  return next
}

export function resetMastery() {
  writeJson(`${PREFIX}.mastery`, {})
}

/* ---------------------------------------------------------------- daily activity & streaks */

export function getActivityLog() {
  return readJson(`${PREFIX}.activity`, {})
}

export function logStudyActivity(points = 1, date = new Date()) {
  const key = todayKey(date)
  const log = getActivityLog()
  const next = { ...log, [key]: (log[key] || 0) + points }
  writeJson(`${PREFIX}.activity`, next)
  return next
}

/** Merges local Study Studio activity with submitted backend attempts for the heatmap & streak. */
export function buildActivityMap(attempts = []) {
  const map = { ...getActivityLog() }
  for (const a of attempts) {
    const ts = a.submittedAt || a.startedAt
    if (!ts) continue
    const key = todayKey(new Date(ts))
    map[key] = (map[key] || 0) + (a.status === 'SUBMITTED' ? 4 : 1)
  }
  return map
}

export function computeStreak(activityMap) {
  let streak = 0
  const d = new Date()
  // Allow streak to continue if user studied today or yesterday.
  if (!activityMap[todayKey(d)]) {
    d.setDate(d.getDate() - 1)
  }
  while (activityMap[todayKey(d)] > 0) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

/* ---------------------------------------------------------------- exam countdown & scratchpad */

export function getExamTarget() {
  return readJson(`${PREFIX}.examTarget`, null) // { date: 'YYYY-MM-DD', code: 'CLF-C02' }
}

export function setExamTarget(target) {
  if (!target) localStorage.removeItem(`${PREFIX}.examTarget`)
  else writeJson(`${PREFIX}.examTarget`, target)
}

export function getAttemptNotes(attemptId) {
  try {
    return localStorage.getItem(`${PREFIX}.notes.${attemptId}`) || ''
  } catch {
    return ''
  }
}

export function setAttemptNotes(attemptId, text) {
  try {
    if (!text) localStorage.removeItem(`${PREFIX}.notes.${attemptId}`)
    else localStorage.setItem(`${PREFIX}.notes.${attemptId}`, text)
  } catch {
    /* ignore */
  }
}
