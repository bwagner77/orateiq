import { withCorrelationId } from '../utils/logger';

export async function notifyFeedbackReady(userId: string, speechId: string, correlationId: string): Promise<void> {
  const logger = withCorrelationId(correlationId);
  // Stub implementation: in future integrate email/webhook/push adapters.
  logger.info({ userId, speechId }, 'Notification: feedback ready (stub)');
}
