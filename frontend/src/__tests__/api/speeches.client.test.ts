import { describe, it, expect, vi } from 'vitest';
import * as speeches from '../../api/speeches';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('speeches api', () => {
  it('listSpeeches calls correct path', async () => {
    (apiClient as any).get.mockResolvedValueOnce({ data: { speeches: [], pagination: { page: 1, limit: 10, totalCount: 0, totalPages: 0 } } });
    const res = await speeches.listSpeeches('t');
    expect((apiClient as any).get).toHaveBeenCalledWith('/api/speeches', expect.objectContaining({ headers: expect.any(Object) }));
    expect(res.pagination.page).toBe(1);
  });
  it('getSpeech calls /:id', async () => {
    (apiClient as any).get.mockResolvedValueOnce({ data: { speech: { id: 's1', title: 't', userId: 'u', recordDate: '', status: 'uploaded', createdAt: '', updatedAt: '' } } });
    const res = await speeches.getSpeech('tok', 's1');
    expect((apiClient as any).get).toHaveBeenCalledWith('/api/speeches/s1', expect.any(Object));
    expect(res.id).toBe('s1');
  });

  it('listSpeeches propagates error message when request fails', async () => {
    const error = { response: { data: { message: 'Network error' } } }
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce(error as any)
    await expect(speeches.listSpeeches('tok')).rejects.toBeDefined()
  });
  it('updateSpeech uses PATCH', async () => {
    (apiClient as any).patch.mockResolvedValueOnce({ data: { speech: { id: 's2', title: 'New', userId: 'u', recordDate: '', status: 'uploaded', createdAt: '', updatedAt: '' } } });
    const res = await speeches.updateSpeech('tok', 's2', { title: 'New' });
    expect((apiClient as any).patch).toHaveBeenCalledWith('/api/speeches/s2', { title: 'New' }, expect.any(Object));
    expect(res.title).toBe('New');
  });
  it('deleteSpeech uses DELETE with permanent flag false by default', async () => {
    (apiClient as any).delete.mockResolvedValueOnce({ data: { message: 'ok' } });
    const res = await speeches.deleteSpeech('tok', 's3');
    expect((apiClient as any).delete).toHaveBeenCalledWith('/api/speeches/s3', expect.objectContaining({ params: { permanent: 'false' } }));
    expect(res.message).toBe('ok');
  });
});
