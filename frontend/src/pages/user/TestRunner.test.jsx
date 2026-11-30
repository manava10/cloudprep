import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, clearCache } from '../../components/ui'
import { ThemeProvider } from '../../theme/ThemeContext'
import TestRunner from './TestRunner'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  save: vi.fn(),
  check: vi.fn(),
  submit: vi.fn(),
}))

vi.mock('../../api/endpoints', () => ({
  attemptApi: {
    session: (...args) => mocks.session(...args),
    save: (...args) => mocks.save(...args),
    check: (...args) => mocks.check(...args),
    submit: (...args) => mocks.submit(...args),
  },
}))

const PRACTICE_SESSION = {
  id: 42,
  mode: 'PRACTICE',
  status: 'IN_PROGRESS',
  testId: 1,
  testTitle: 'CLF-C02 Mock 1',
  certificationCode: 'CLF-C02',
  certificationName: 'AWS Cloud Practitioner',
  startedAt: new Date().toISOString(),
  deadline: null,
  serverTime: new Date().toISOString(),
  remainingSeconds: null,
  totalQuestions: 2,
  questions: [
    {
      questionId: 101,
      position: 1,
      text: 'Which service stores objects?',
      type: 'SINGLE',
      selectCount: 1,
      domain: 'Cloud Technology',
      difficulty: 'EASY',
      options: [
        { id: 1, text: 'Amazon S3', explanation: null },
        { id: 2, text: 'Amazon EC2', explanation: null },
      ],
      selectedOptionIds: [],
      flagged: false,
      checked: false,
      correct: null,
      correctOptionIds: [],
      explanation: null,
      services: [],
      imageUrl: null,
      referenceUrl: null,
      timeSpentSeconds: 0,
    },
    {
      questionId: 102,
      position: 2,
      text: 'Which service runs virtual servers?',
      type: 'SINGLE',
      selectCount: 1,
      domain: 'Cloud Technology',
      difficulty: 'MEDIUM',
      options: [
        { id: 3, text: 'Amazon EC2', explanation: null },
        { id: 4, text: 'Amazon RDS', explanation: null },
      ],
      selectedOptionIds: [],
      flagged: false,
      checked: false,
      correct: null,
      correctOptionIds: [],
      explanation: null,
      services: [],
      imageUrl: null,
      referenceUrl: null,
      timeSpentSeconds: 0,
    },
  ],
}

function renderRunner() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/attempts/42']}>
          <Routes>
            <Route path="/attempts/:attemptId" element={<TestRunner />} />
            <Route path="/attempts/:attemptId/result" element={<div>Result screen</div>} />
            <Route path="/dashboard" element={<div>Dashboard screen</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  )
}

describe('TestRunner', () => {
  beforeEach(() => {
    clearCache()
    localStorage.clear()
    mocks.session.mockReset()
    mocks.save.mockReset()
    mocks.check.mockReset()
    mocks.submit.mockReset()
    mocks.session.mockResolvedValue(PRACTICE_SESSION)
    mocks.save.mockResolvedValue({})
  })

  it('waits for in-flight answer save before calling checkAnswer', async () => {
    const order = []
    let resolveSave
    mocks.save.mockImplementation(
      () =>
        new Promise((res) => {
          resolveSave = () => {
            order.push('save-finished')
            res({})
          }
        }),
    )
    mocks.check.mockImplementation(async () => {
      order.push('check-called')
      return {
        questionId: 101,
        correct: true,
        correctOptionIds: [1],
        explanation: 'S3 is object storage.',
        optionExplanations: [],
        referenceUrl: null,
        services: ['Amazon S3'],
      }
    })

    renderRunner()
    const optA = await screen.findByRole('radio', { name: /Amazon S3/i })
    fireEvent.click(optA)

    const checkBtn = screen.getAllByRole('button', { name: 'Check answer' })[0]
    fireEvent.click(checkBtn)

    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1))
    // check must NOT fire before save resolves
    expect(mocks.check).not.toHaveBeenCalled()
    resolveSave()

    await waitFor(() => expect(screen.getByText('S3 is object storage.')).toBeInTheDocument())
    expect(order).toEqual(['save-finished', 'check-called'])
  })

  it('blocks keyboard shortcuts while the shortcuts modal or answer sheet is open', async () => {
    renderRunner()
    await screen.findByText('Which service stores objects?')

    // Open shortcuts modal via '?'
    fireEvent.keyDown(window, { key: '?' })
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()

    // Pressing KeyA while modal is open must NOT select option A
    fireEvent.keyDown(window, { key: 'a', code: 'KeyA' })
    expect(mocks.save).not.toHaveBeenCalled()

    // Close modal with Escape, then KeyA works and Shift+KeyB crosses out option B
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.keyDown(window, { key: 'a', code: 'KeyA' })
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('42', 101, { selectedOptionIds: [1] }))

    fireEvent.keyDown(window, { key: 'B', code: 'KeyB', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Restore option B' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('cleans up struck options from localStorage on submit', async () => {
    localStorage.setItem('cloudprep.struck.42', JSON.stringify({ 101: [2] }))
    mocks.submit.mockResolvedValue({ summary: { id: 42 } })

    renderRunner()
    await screen.findByText('Which service stores objects?')

    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    fireEvent.click(screen.getByRole('button', { name: 'Finish and see report' }))

    await waitFor(() => expect(screen.getByText('Result screen')).toBeInTheDocument())
    expect(localStorage.getItem('cloudprep.struck.42')).toBeNull()
  })
})
