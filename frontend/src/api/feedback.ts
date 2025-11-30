import apiClient from './client';
import type { Speech } from './speeches';

export type FeedbackResponse = {
  correlationId: string;
  feedback: Speech['aiFeedback'] | null;
  message?: string;
};

export async function getFeedback(token: string, speechId: string): Promise<FeedbackResponse> {
  const res = await apiClient.get(`/api/speeches/${speechId}/feedback`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data as FeedbackResponse;
}
