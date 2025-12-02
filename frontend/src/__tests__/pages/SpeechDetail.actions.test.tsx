import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import SpeechDetail from '../../../src/pages/SpeechDetail'

vi.mock('../../../src/api/speeches', () => ({
  getSpeech: vi.fn(async (_t: string, _id: string) => ({
    id: 'sp-1',
    title: 'My Talk',
    status: 'uploaded',
    transcript: null,
    aiFeedback: null,
    lastStageTimestamps: {},
    updatedAt: new Date().toISOString(),
  })),
  getSpeechStatus: vi.fn(async () => ({ id: 'sp-1', status: 'uploaded', lastStageTimestamps: {}, updatedAt: new Date().toISOString() })),
  getAudioUrl: vi.fn(async () => ({
    correlationId: 'cid-1',
    url: 'http://localhost/audio.mp3',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    ttlSeconds: 600,
  })),
  updateSpeech: vi.fn(async (_t: string, _id: string, body: any) => ({
    id: 'sp-1',
    title: body.title ?? 'My Talk',
    status: 'uploaded',
    transcript: null,
    aiFeedback: null,
    lastStageTimestamps: {},
    updatedAt: new Date().toISOString(),
  })),
  deleteSpeech: vi.fn(async () => undefined),
}))

vi.mock('../../../src/api/feedback', () => ({
  getFeedback: vi.fn(async () => ({ feedback: null }))
}))

// Use real timers to keep RTL waitFor/findBy* working

describe('SpeechDetail actions', () => {
  it('opens delete modal and cancels', async () => {
    render(
      <MemoryRouter initialEntries={["/speech/sp-1"]}>
        <Routes>
          <Route path="/speech/:id" element={<SpeechDetail />} />
        </Routes>
      </MemoryRouter>
    )

    // Wait for initial load
    await screen.findByText('My Talk')

    // Open delete modal
    fireEvent.click(screen.getByText('Delete'))
    // Cancel button should close modal
    const cancelBtn = await screen.findByText('Cancel')
    fireEvent.click(cancelBtn)

    // Modal should be closed; Cancel no longer visible
    await waitFor(() => {
      expect(screen.queryByText('Cancel')).toBeNull()
    })
  })

  it('clicks Edit but cancels prompts', async () => {
    const promptSpy = vi.spyOn(window, 'prompt')
    promptSpy.mockReturnValueOnce(null) // cancel title prompt

    render(
      <MemoryRouter initialEntries={["/speech/sp-1"]}>
        <Routes>
          <Route path="/speech/:id" element={<SpeechDetail />} />
        </Routes>
      </MemoryRouter>
    )

    await screen.findByText('My Talk')
    fireEvent.click(screen.getByText('Edit'))

    // Title unchanged after prompt cancel
    expect(await screen.findByText('My Talk')).toBeInTheDocument()

    promptSpy.mockRestore()
  })
})
