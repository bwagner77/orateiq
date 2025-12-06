import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import UploadModal from '../../components/UploadModal'

// Mock useAudioUpload to avoid side effects/hangs
vi.mock('../../hooks/useAudioUpload', () => ({
  useAudioUpload: () => ({
    upload: vi.fn().mockResolvedValue({ speechId: 'test-id' }),
    uploading: false,
    progress: 0,
    error: null,
    reset: vi.fn()
  })
}))

// Mock uploadSpeech to control server error path
vi.mock('../../../src/api/speeches', () => ({
  uploadSpeech: vi.fn(),
}))

const { uploadSpeech } = await import('../../../src/api/speeches') as any

describe('UploadModal (error paths)', () => {
  it('shows error when non-WAV file is submitted', async () => {
    const onSuccess = vi.fn()
    render(<UploadModal onClose={() => {}} onSuccess={onSuccess} />)

    const titleInput = screen.getByPlaceholderText(/E.g., Team presentation practice/i)
    fireEvent.change(titleInput, { target: { value: 'Bad File' } })

    const fileInput = screen.getByLabelText(/Choose File/i) as HTMLInputElement
    const nonWav = new File(['abc'], 'clip.mp3', { type: 'audio/mpeg' })
    // set file
    fireEvent.change(fileInput, { target: { files: [nonWav] } })

    // submit
    fireEvent.click(screen.getByRole('button', { name: /Upload/i }))

    expect(
      await screen.findByText(/Only WAV files are supported\./i)
    ).toBeInTheDocument()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('shows server error message when upload fails', async () => {
    const onSuccess = vi.fn()
    render(<UploadModal onClose={() => {}} onSuccess={onSuccess} />)

    const titleInput = screen.getByPlaceholderText(/E.g., Team presentation practice/i)
    fireEvent.change(titleInput, { target: { value: 'Server Error Case' } })

    const fileInput = screen.getByLabelText(/Choose File/i) as HTMLInputElement
    const wav = new File(['abc'], 'clip.wav', { type: 'audio/wav' })
    fireEvent.change(fileInput, { target: { files: [wav] } })

    // Arrange mock to reject like Axios error shape
    ;(uploadSpeech as any).mockRejectedValueOnce({ response: { data: { error: { message: 'Server exploded' } } } })

    fireEvent.click(screen.getByRole('button', { name: /Upload/i }))

    await waitFor(() => {
      expect(screen.getByText(/Server exploded/i)).toBeInTheDocument()
    })
    expect(onSuccess).not.toHaveBeenCalled()
  })
})
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import UploadModal from '../../components/UploadModal'
vi.mock('../../hooks/useAudioUpload', () => ({
  useAudioUpload: () => ({
    upload: vi.fn().mockResolvedValue({ speechId: 'test-id' }),
    uploading: false,
    progress: 0,
    error: null,
    reset: vi.fn()
  })
}))

// Mock uploadSpeech to control server error path
vi.mock('../../../src/api/speeches', () => ({
  uploadSpeech: vi.fn(),
}))

const { uploadSpeech } = await import('../../../src/api/speeches') as any

describe('UploadModal (error paths)', () => {
  it('shows error when non-WAV file is submitted', async () => {
    const onSuccess = vi.fn()
    render(<UploadModal onClose={() => {}} onSuccess={onSuccess} />)

    const titleInput = screen.getByPlaceholderText(/E.g., Team presentation practice/i)
    fireEvent.change(titleInput, { target: { value: 'Bad File' } })

    const fileInput = screen.getByLabelText(/Choose File/i) as HTMLInputElement
    const nonWav = new File(['abc'], 'clip.mp3', { type: 'audio/mpeg' })
    // set file
    fireEvent.change(fileInput, { target: { files: [nonWav] } })

    // submit
    fireEvent.click(screen.getByRole('button', { name: /Upload/i }))

    expect(
      await screen.findByText(/Only WAV files are supported\. Please convert your audio to WAV and try again\./i)
    ).toBeInTheDocument()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('shows server error message when upload fails', async () => {
    const onSuccess = vi.fn()
    render(<UploadModal onClose={() => {}} onSuccess={onSuccess} />)

    const titleInput = screen.getByPlaceholderText(/E.g., Team presentation practice/i)
    fireEvent.change(titleInput, { target: { value: 'Server Error Case' } })

    const fileInput = screen.getByLabelText(/Choose File/i) as HTMLInputElement
    const wav = new File(['abc'], 'clip.wav', { type: 'audio/wav' })
    fireEvent.change(fileInput, { target: { files: [wav] } })

    // Arrange mock to reject like Axios error shape
    ;(uploadSpeech as any).mockRejectedValueOnce({ response: { data: { error: { message: 'Server exploded' } } } })

    fireEvent.click(screen.getByRole('button', { name: /Upload/i }))

    await waitFor(() => {
      expect(screen.getByText(/Server exploded/i)).toBeInTheDocument()
    })
    expect(onSuccess).not.toHaveBeenCalled()
  })
})
