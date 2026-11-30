import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DifficultyMeter, QuestionImage, RichText, ServiceTags } from './QuestionBits'

describe('QuestionBits', () => {
  it('renders paragraphs, inline code, and syntax-highlighted fenced blocks safely without raw HTML injection', () => {
    const sample = [
      'Check `aws s3 ls` first and <script>alert(1)</script>.',
      '',
      '```json',
      '{ "Effect": "Allow", "Count": 2 }',
      '```',
    ].join('\n')

    const { container } = render(<RichText text={sample} />)
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText('aws s3 ls').tagName).toBe('CODE')
    expect(screen.getByText('json')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument()
    expect(screen.getByText('"Allow"')).toBeInTheDocument()
  })

  it('supports interactive ServiceTags filtering', () => {
    const onSelect = vi.fn()
    render(<ServiceTags services={['Amazon S3', 'AWS KMS']} active="Amazon S3" onSelect={onSelect} />)

    const s3Btn = screen.getByRole('button', { name: 'Amazon S3' })
    const kmsBtn = screen.getByRole('button', { name: 'AWS KMS' })
    expect(s3Btn).toHaveAttribute('aria-pressed', 'true')
    expect(kmsBtn).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(kmsBtn)
    expect(onSelect).toHaveBeenCalledWith('AWS KMS')

    fireEvent.click(s3Btn)
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('opens and closes the QuestionImage lightbox modal', () => {
    render(<QuestionImage src="https://example.com/arch.png" />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect diagram full size' }))
    expect(screen.getByRole('dialog', { name: 'Question diagram zoom view' })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Question diagram zoom view' })).not.toBeInTheDocument()
  })

  it('renders DifficultyMeter only for valid levels', () => {
    const { rerender, container } = render(<DifficultyMeter value="HARD" />)
    expect(screen.getByText('Hard')).toBeInTheDocument()

    rerender(<DifficultyMeter value={null} />)
    expect(container.firstChild).toBeNull()
  })
})
