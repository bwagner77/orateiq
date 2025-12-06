import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import AudioPlayer from '../components/AudioPlayer';
import TranscriptView from '../components/TranscriptView';
import FeedbackPanel from '../components/FeedbackPanel';
import { getSpeech, getSpeechStatus, Speech, StatusResponse, updateSpeech, deleteSpeech } from '../api/speeches';
import Modal from '../components/Modal';
import { getFeedback } from '../api/feedback';
import { usePolling } from '../hooks/usePolling';

// TODO: Replace with AuthContext in Phase 8
export default function SpeechDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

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
    interval: 5000,
    enabled: !!id,
    stopCondition: (d) => d.status === 'feedback_ready' || d.status === 'failed',
  });

  useEffect(() => {
    if (!statusData) return;
    // Update local status immediately
    setSpeech((prev) => prev ? { ...prev, status: statusData.status, lastStageTimestamps: statusData.lastStageTimestamps, updatedAt: statusData.updatedAt } : prev);
    // If transcript not yet present or status changed, refresh full speech to pick up new transcript/analysis
    if (id) {
      getSpeech(token, id)
        .then((sp) => setSpeech(sp))
        .catch(() => {/* silent */});
    }
  }, [statusData, id, token]);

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

  // When feedback becomes ready, also refresh full speech (including transcript) to update immediately
  useEffect(() => {
    if (!statusData || !id) return;
    if (statusData.status === 'feedback_ready') {
      getSpeech(token, id)
        .then((sp) => setSpeech(sp))
        .catch(() => {/* silent */});
    }
  }, [statusData?.status, id, token]);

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
    <div className="min-h-screen bg-gray-300">
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Responsive button group */}
      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-md bg-slate-600 text-white hover:bg-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-300 transition shadow-sm w-full sm:w-auto"
          aria-label="Back to Dashboard"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Back to Dashboard</span>
        </button>
        <button
          className="inline-flex items-center justify-center px-4 h-10 rounded-md bg-slate-600 text-white hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium w-full sm:w-auto"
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
          className="inline-flex items-center justify-center px-4 h-10 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium w-full sm:w-auto"
          disabled={deleting}
          onClick={() => setShowDeleteModal(true)}
        >
          Delete
        </button>
      </div>
      {/* Title and status */}
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">{speech.title}</h1>
          <div className="mt-1 inline-flex items-center gap-2">
            <span className="text-lg"><StatusBadge status={speech.status} /></span>
            {![ 'feedback_ready', 'failed', 'completed', 'error' ].includes(speech.status) && (
              <svg className="w-5 h-5 animate-spin text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" className="opacity-25" />
                <path className="opacity-75" d="M4 12a8 8 0 018-8" />
              </svg>
            )}
          </div>
        </div>
      </div>

      <AudioPlayer speechId={speech.id} />

      {/* Combined Analysis & Transcription Panel */}
      <div className="bg-white rounded-md shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900">Analysis & Transcription</h2>

        {/* Feedback display with loading and mode-driven layout */}
        <div className="mt-4">
          <FeedbackPanel
            feedback={(speech as any).aiFeedback as any}
            mode={(speech as any).mode || 'practice'}
            loading={feedbackLoading}
          />
        </div>

        {statusData?.error && (
          <div className="text-sm text-red-600 mt-4">Processing error: {statusData.error}</div>
        )}

        {/* Divider to separate sections */}
        {speech.transcript && (
          <div className="border-t mt-6 pt-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-900">Transcription</h3>
            <div className="prose max-w-none">
              <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                {typeof speech.transcript === 'string' ? (speech.transcript as any) : (speech.transcript as any)?.text || ''}
              </p>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={showDeleteModal}
        onClose={() => !deleting && setShowDeleteModal(false)}
        title="Delete Speech?"
        footer={
          <>
            <button
              type="button"
              className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              onClick={() => setShowDeleteModal(false)}
              disabled={deleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              disabled={deleting}
              onClick={async () => {
                try {
                  setDeleting(true);
                  await deleteSpeech(token, speech.id);
                  navigate('/dashboard');
                } catch (e: any) {
                  alert(e?.message || 'Failed to delete');
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </>
        }
      >
        <p>Are you sure you want to delete <strong>{speech.title}</strong>? This action cannot be undone.</p>
      </Modal>
    </div>
    </div>
  );
}
