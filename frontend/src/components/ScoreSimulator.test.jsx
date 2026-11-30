import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ScoreSimulator from './ScoreSimulator'

describe('ScoreSimulator', () => {
  it('switches exams and recalculates scaled score as sliders change', () => {
    render(<ScoreSimulator />)

    expect(screen.getByText('Interactive AWS Score Simulator')).toBeInTheDocument()

    // Click "Exam ready" preset -> passes CLF-C02 (pass 700)
    fireEvent.click(screen.getByRole('button', { name: 'Exam ready' }))
    expect(screen.getByText('Estimated Pass')).toBeInTheDocument()

    // Click "Just starting" preset -> below pass mark
    fireEvent.click(screen.getByRole('button', { name: 'Just starting' }))
    expect(screen.getByText(/pts below pass/)).toBeInTheDocument()

    // Switch to SAA-C03 -> shows SAA domain labels
    fireEvent.click(screen.getByRole('tab', { name: 'SAA-C03' }))
    expect(screen.getByLabelText(/Design Secure Architectures/)).toBeInTheDocument()
  })
})
