import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import AudioPlayer from '../components/AudioPlayer';
import TranscriptView from '../components/TranscriptView';
import FeedbackPanel from '../components/FeedbackPanel';
import { getSpeech, getSpeechStatus, Speech, StatusResponse } from '../api/speeches';
import { usePolling } from '../hooks/usePolling';

// TODO: Replace with AuthContext in Phase 8
export default function SpeechDetail() {
  const { id } = useParams<{ id: string }>();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    interval: 10000,
    enabled: !!id,
    stopCondition: (d) => d.status === 'feedback_ready' || d.status === 'failed',
  });

  useEffect(() => {
    if (!statusData || !speech) return;
    if (statusData.status && statusData.status !== speech.status) {
      setSpeech({ ...speech, status: statusData.status, lastStageTimestamps: statusData.lastStageTimestamps, updatedAt: statusData.updatedAt });
    }
  }, [statusData]);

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
