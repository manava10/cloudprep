import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildActivityMap,
  computeStreak,
  getSavedQuestions,
  isQuestionBookmarked,
  logStudyActivity,
  recordMissedQuestions,
  setCardMastery,
  todayKey,
  toggleBookmarkQuestion,
} from './studyStore'

describe('studyStore', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('bookmarks and unbookmarks questions cleanly', () => {
    const q = {
      questionId: 7,
      domain: 'Security and Compliance',
      text: 'Which service detects threats?',
      options: [
        { id: 1, text: 'Amazon GuardDuty', correct: true },
        { id: 2, text: 'AWS Artifact', correct: false },
      ],
      explanation: 'GuardDuty detects threats.',
    }

    expect(toggleBookmarkQuestion(q)).toBe(true)
    expect(isQuestionBookmarked(7)).toBe(true)
    expect(getSavedQuestions()[0].correctAnswers).toEqual(['Amazon GuardDuty'])

    expect(toggleBookmarkQuestion(q)).toBe(false)
    expect(isQuestionBookmarked(7)).toBe(false)
    expect(getSavedQuestions()).toHaveLength(0)
  })

  it('captures missed questions without overwriting bookmarks', () => {
    const missed = {
      questionId: 9,
      domain: 'Cloud Concepts',
      text: 'Missed question',
      correct: false,
      options: [{ id: 1, text: 'Right', correct: true }],
    }
    const right = {
      questionId: 10,
      domain: 'Cloud Concepts',
      text: 'Right question',
      correct: true,
      options: [{ id: 2, text: 'Right', correct: true }],
    }

    toggleBookmarkQuestion(missed)
    recordMissedQuestions([missed, right], { certificationCode: 'CLF-C02' })

    const saved = getSavedQuestions()
    expect(saved).toHaveLength(1)
    expect(saved[0].mistake).toBe(true)
    expect(saved[0].bookmarked).toBe(true)
  })

  it('tracks mastery and computes consecutive study streaks', () => {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)

    logStudyActivity(2, yesterday)
    setCardMastery('fc-1', 'mastered')

    const map = buildActivityMap([{ status: 'SUBMITTED', submittedAt: today.toISOString() }])
    expect(map[todayKey(today)]).toBeGreaterThanOrEqual(5)
    expect(computeStreak(map)).toBe(2)
  })
})
