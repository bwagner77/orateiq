import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import AudioPlayer from '../components/AudioPlayer';
import TranscriptView from '../components/TranscriptView';
import FeedbackPanel from '../components/FeedbackPanel';
import { getSpeech, getSpeechStatus, Speech, StatusResponse, updateSpeech, deleteSpeech } from '../api/speeches';
import { getFeedback } from '../api/feedback';
import { usePolling } from '../hooks/usePolling';

// TODO: Replace with AuthContext in Phase 8
export default function SpeechDetail() {
  const { id } = useParams<{ id: string }>();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!id) return;
    setLoading(true);
    getSpeech(token, id)
      .then((sp) => {
        if (!mounted) return;
        setSpeech(sp);
        setError(null);
      })
      .catch((err) => setError(err?.message || 'Failed to fetch speech'))
      .finally(() => setLoading(false));
    return () => {
      mounted = false;
    };
  }, [id, token]);

  const { data: statusData } = usePolling<StatusResponse>({
    queryFn: async () => {
      if (!id) throw new Error('Missing id');
      return getSpeechStatus(token, id);
    },
    interval: 3000,
    enabled: !!id,
    stopCondition: (d) => d.status === 'feedback_ready' || d.status === 'failed',
  });

  useEffect(() => {
    if (!statusData || !speech) return;
    if (statusData.status && statusData.status !== speech.status) {
      setSpeech({ ...speech, status: statusData.status, lastStageTimestamps: statusData.lastStageTimestamps, updatedAt: statusData.updatedAt });
    }
  }, [statusData]);

  useEffect(() => {
    // Fetch feedback once status transitions to feedback_ready and we don't have it yet
    if (!speech || !id) return;
    if (speech.status === 'feedback_ready' && !speech.aiFeedback) {
      getFeedback(token, speech.id)
        .then((res) => {
          if (res.feedback) setSpeech({ ...speech, aiFeedback: res.feedback });
        })
        .catch(() => {/* silent */});
    }
  }, [speech?.status, speech?.aiFeedback, id, token]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <p>Loading...</p>
      </div>
    );
  }

  if (error || !speech) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <p className="text-red-600">{error || 'Not found'}</p>
      </div>
    );
  }

  const feedbackLoading = speech.status !== 'feedback_ready';

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{speech.title}</h1>
          <div className="mt-2"><StatusBadge status={speech.status} /></div>
        </div>
        <div className="flex gap-2">
          <button
            className="px-3 py-1 border rounded disabled:opacity-50"
            disabled={saving}
            onClick={async () => {
              const newTitle = window.prompt('Edit title', speech.title);
              if (newTitle === null) return;
              const newDescription = window.prompt('Edit description (optional)', speech.description || '') || '';
              try {
                setSaving(true);
                const updated = await updateSpeech(token, speech.id, { title: newTitle, description: newDescription || null });
                setSpeech(updated);
              } catch (e: any) {
                alert(e?.message || 'Failed to update');
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Saving…' : 'Edit'}
          </button>
          <button
            className="px-3 py-1 border rounded text-red-600 border-red-600 disabled:opacity-50"
            disabled={deleting}
            onClick={async () => {
              if (!window.confirm('Delete this speech? This may be permanent if past retention.')) return;
              try {
                setDeleting(true);
                await deleteSpeech(token, speech.id);
                window.history.back();
              } catch (e: any) {
                alert(e?.message || 'Failed to delete');
              } finally {
                setDeleting(false);
              }
            }}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>

      <AudioPlayer speechId={speech.id} />

      {speech.transcript && <TranscriptView transcript={speech.transcript as any} />}

      {/* Feedback display with loading and mode-driven layout */}
      <FeedbackPanel
        feedback={(speech as any).aiFeedback as any}
        mode={(speech as any).mode || 'practice'}
        loading={feedbackLoading}
      />

      {statusData?.error && (
        <div className="text-sm text-red-600">Processing error: {statusData.error}</div>
      )}
    </div>
  );
}
