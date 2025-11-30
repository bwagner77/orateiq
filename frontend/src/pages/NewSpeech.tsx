import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';

export default function NewSpeech() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetDuration, setTargetDuration] = useState<number>(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = { title, content, targetDuration } as any;
      const resp = await apiClient.post('/api/speeches', payload);
      const speechId = resp?.data?.id || resp?.data?._id || resp?.data?.speech?.id || resp?.data?.speech?._id;
      if (!speechId) {
        throw new Error('Unexpected response: missing speech id');
      }
      navigate(`/speeches/${speechId}`);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err?.message || 'Failed to create speech');
    } finally {
      setLoading(false);
    }
  }, [content, navigate, targetDuration, title]);

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-xl font-semibold mb-4">Create New Speech</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="title">Title</label>
          <input
            id="title"
            type="text"
            className="w-full border rounded px-3 py-2"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="content">Content</label>
          <textarea
            id="content"
            className="w-full border rounded px-3 py-2 h-40"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste or write your speech text here"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="targetDuration">Target Duration (seconds)</label>
          <input
            id="targetDuration"
            type="number"
            min={10}
            className="w-full border rounded px-3 py-2"
            value={targetDuration}
            onChange={(e) => setTargetDuration(Number(e.target.value))}
            required
          />
        </div>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="flex gap-3">
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-60"
            disabled={loading}
          >
            {loading ? 'Creating…' : 'Create Speech'}
          </button>
          <button
            type="button"
            className="border px-4 py-2 rounded"
            onClick={() => navigate('/')}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
