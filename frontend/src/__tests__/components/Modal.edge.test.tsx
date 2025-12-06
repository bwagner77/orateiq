import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Modal from '../../components/Modal'

describe('Modal edge cases', () => {
  it('does not render content when open is false', () => {
    render(<Modal open={false} onClose={() => {}}><div>Hidden</div></Modal>)
    expect(screen.queryByText('Hidden')).toBeNull()
  })
})
