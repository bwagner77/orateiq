import { describe, it, expect, vi } from 'vitest';
import { getFeedback } from '../../api/feedback';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { get: vi.fn() },
}));

describe('feedback api', () => {
  it('getFeedback calls correct path and returns payload', async () => {
    (apiClient as any).get.mockResolvedValueOnce({ data: { correlationId: 'c1', feedback: { overallScore: 80 } } });
    const res = await getFeedback('tok', 'speech123');
    expect((apiClient as any).get).toHaveBeenCalledWith('/api/speeches/speech123/feedback', expect.any(Object));
    expect(res.feedback?.overallScore).toBe(80);
  });
});
