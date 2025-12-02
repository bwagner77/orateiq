import { notifyFeedbackReady } from '../../../src/services/notificationService'

// Spy on logger helper to ensure it is used
jest.mock('../../../src/utils/logger', () => ({
  withCorrelationId: jest.fn(() => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }))
}))

import { withCorrelationId } from '../../../src/utils/logger'

describe('notificationService', () => {
  it('uses withCorrelationId and logs info with userId/speechId', async () => {
    const corr = 'cid-123'
    await notifyFeedbackReady('usr-1', 'sp-1', corr)
    expect(withCorrelationId).toHaveBeenCalledWith(corr)
    const logger = (withCorrelationId as jest.Mock).mock.results[0].value
    expect(logger.info).toHaveBeenCalledWith({ userId: 'usr-1', speechId: 'sp-1' }, expect.stringMatching(/Notification: feedback ready/i))
  })
})
