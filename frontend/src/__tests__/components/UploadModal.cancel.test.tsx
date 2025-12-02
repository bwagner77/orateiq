import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import UploadModal from '../../components/UploadModal'

const resetSpy = vi.fn()

vi.mock('../../../src/hooks/useAudioUpload', () => ({
  useAudioUpload: () => ({
    upload: vi.fn(),
    uploading: false,
    progress: 0,
    error: null,
    reset: resetSpy,
    state: 'idle',
    result: null,
  }),
}))

describe('UploadModal cancel flow', () => {
  beforeEach(() => {
    resetSpy.mockClear()
  })

  it('Cancel button calls reset and onClose', () => {
    const onClose = vi.fn()
    render(<UploadModal onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))

    expect(resetSpy).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Top-right close (✕) calls reset and onClose', () => {
    const onClose = vi.fn()
    render(<UploadModal onClose={onClose} />)

    fireEvent.click(screen.getByText('✕'))

    expect(resetSpy).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
