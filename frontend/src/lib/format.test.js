import { describe, expect, it } from 'vitest'
import { choose, formatClock, formatDuration, formatShortDuration, levelLabel, pct, stripChooseHint } from './format'

describe('format helpers', () => {
  it('formats countdown clocks with and without hours', () => {
    expect(formatClock(5400)).toBe('1:30:00')
    expect(formatClock(3665)).toBe('1:01:05')
    expect(formatClock(75)).toBe('1:15')
    expect(formatClock(5)).toBe('0:05')
    expect(formatClock(-10)).toBe('0:00')
  })

  it('formats long and short durations cleanly', () => {
    expect(formatDuration(3725)).toBe('1 h 2 min')
    expect(formatDuration(180)).toBe('3 min')
    expect(formatDuration(42)).toBe('42 s')

    expect(formatShortDuration(45)).toBe('45s')
    expect(formatShortDuration(95)).toBe('1m 35s')
    expect(formatShortDuration(120)).toBe('2m')
  })

  it('formats labels, percentages, and strips trailing choose hints', () => {
    expect(levelLabel('ASSOCIATE')).toBe('Associate')
    expect(levelLabel('')).toBe('')
    expect(choose(2)).toBe('Choose TWO')
    expect(choose(3)).toBe('Choose THREE')
    expect(stripChooseHint('Which two services scale? (Choose TWO.)')).toBe('Which two services scale?')
    expect(stripChooseHint('Pick one (Select two)')).toBe('Pick one')
    expect(pct(60.775)).toBe('60.8%')
    expect(pct(null)).toBe('–')
  })
})
