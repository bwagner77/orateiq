import { Speech } from '../../../src/models/Speech'

describe('Speech model instance methods', () => {
  const base = {
    id: 'sp-1',
    userId: 'usr-1',
    title: 'Title',
    recordDate: new Date(),
    status: 'uploaded',
    audioMetadata: { filePath: 'blob', format: 'WAV', fileSize: 1, duration: 10, uploadedAt: new Date() },
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  it('markTranscribing sets status and timestamp', async () => {
    const doc: any = new Speech({ ...base })
    doc.save = jest.fn().mockResolvedValue(doc)
    await doc.markTranscribing()
    expect(doc.status).toBe('transcribing')
    expect(doc.lastStageTimestamps.transcribing).toBeInstanceOf(Date)
    expect(doc.save).toHaveBeenCalled()
  })

  it('markAnalyzing sets status and timestamp', async () => {
    const doc: any = new Speech({ ...base })
    doc.save = jest.fn().mockResolvedValue(doc)
    await doc.markAnalyzing()
    expect(doc.status).toBe('analyzing')
    expect(doc.lastStageTimestamps.analyzing).toBeInstanceOf(Date)
    expect(doc.save).toHaveBeenCalled()
  })

  it('markGeneratingFeedback sets status and timestamp', async () => {
    const doc: any = new Speech({ ...base })
    doc.save = jest.fn().mockResolvedValue(doc)
    await doc.markGeneratingFeedback()
    expect(doc.status).toBe('generating_feedback')
    expect(doc.lastStageTimestamps.generating_feedback).toBeInstanceOf(Date)
    expect(doc.save).toHaveBeenCalled()
  })

  it('markFeedbackReady sets status and timestamp', async () => {
    const doc: any = new Speech({ ...base })
    doc.save = jest.fn().mockResolvedValue(doc)
    await doc.markFeedbackReady()
    expect(doc.status).toBe('feedback_ready')
    expect(doc.lastStageTimestamps.feedback_ready).toBeInstanceOf(Date)
    expect(doc.save).toHaveBeenCalled()
  })
})
