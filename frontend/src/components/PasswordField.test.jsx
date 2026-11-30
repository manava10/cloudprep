import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PasswordInput, PasswordRules, isStrongPassword } from './PasswordField'

describe('PasswordField', () => {
  it('validates password strength rules accurately', () => {
    expect(isStrongPassword('short1')).toBe(false)
    expect(isStrongPassword('allletters')).toBe(false)
    expect(isStrongPassword('12345678')).toBe(false)
    expect(isStrongPassword('CloudPrep1')).toBe(true)
  })

  it('toggles password visibility via the eye button', () => {
    render(<PasswordInput label="Password" value="Secret123" onChange={() => {}} />)
    const input = screen.getByLabelText('Password')
    expect(input).toHaveAttribute('type', 'password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(input).toHaveAttribute('type', 'text')

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('highlights satisfied password requirements', () => {
    const { rerender } = render(<PasswordRules password="abc" />)
    expect(screen.getByText('At least 8 characters')).toHaveClass('text-muted')
    expect(screen.getByText('A letter')).toHaveClass('text-pass')
    expect(screen.getByText('A number')).toHaveClass('text-muted')

    rerender(<PasswordRules password="CloudPrep9" />)
    expect(screen.getByText('At least 8 characters')).toHaveClass('text-pass')
    expect(screen.getByText('A number')).toHaveClass('text-pass')
  })
})
