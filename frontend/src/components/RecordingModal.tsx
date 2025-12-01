import { useMemo, useState } from 'react';
import Modal from './Modal';
import { useRecorder } from '../hooks/useRecorder';
import { uploadSpeech } from '../api/speeches';
import { convertToWav } from '../utils/audioConverter';

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: (id: string) => void;
};

export default function RecordingModal({ open, onClose, onSuccess }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);

  const rec = useRecorder({ maxDurationSeconds: 900 });

  const totalBlob = rec.audioChunks.length ? new Blob(rec.audioChunks, { type: 'audio/webm' }) : null;

  const footer = (
    <div className="flex items-center justify-between w-full">
      <div className="text-sm text-gray-600">
        {rec.recording ? (
          <span>Recording… {rec.duration}s {rec.paused ? '(paused)' : ''}</span>
        ) : totalBlob ? (
          <span>{(totalBlob.size / 1024).toFixed(1)} KB</span>
        ) : (
          <span>Ready to record</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {!rec.recording && totalBlob && (
          <button
            className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
            disabled={uploading}
            onClick={async () => {
              if (!totalBlob) return;
              if (!title.trim()) {
                setError('Please enter a title');
                return;
              }
              try {
                setError(null);
                setUploading(true);
                // Convert WebM to WAV for backend WAV-only policy
                const wavBlob = await convertToWav(totalBlob);
                console.log('[RecordingModal] Converted WAV size:', wavBlob.size);
                const speech = await uploadSpeech(
                  token,
                  new File([wavBlob], 'recording.wav', { type: 'audio/wav' }),
                  { title: title.trim(), description: description.trim() || undefined, mode: 'practice' }
                );
                console.log('[RecordingModal] Upload response speech:', speech);
                if (!speech || !speech.id) throw new Error('Upload succeeded but server did not return an id');
                onSuccess(speech.id);
                onClose();
              } catch (e: any) {
                console.error('[RecordingModal] Upload error:', e);
                const errorMessage = e?.response?.data?.error?.message || e?.message || 'Failed to convert or upload. Try again or use Upload.';
                setError(errorMessage);
              } finally {
                setUploading(false);
              }
            }}
          >
            {uploading ? 'Converting and Uploading…' : 'Upload Recording'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={() => {
        // Block closing while recording or uploading
        if (uploading || rec.recording) return;
        onClose();
      }}
      title="Record a Speech"
      footer={footer}
    >
      {error && (
        <div className="p-3 mb-3 rounded bg-red-50 text-red-700 border border-red-200 text-sm">{error}</div>
      )}
      {!rec.supported && (
        <div className="p-3 mb-3 rounded bg-yellow-50 text-yellow-800 border border-yellow-200">
          Recording is not supported in this browser. You can still upload a WAV file using the Upload option.
        </div>
      )}
      <div className="space-y-4">
        {/* Recording Controls */}
        {rec.supported && (
          <div className="border rounded-md p-4 bg-gray-50">
            <div className="flex items-center justify-center gap-3 mb-3">
              {!rec.recording && !totalBlob && (
                <button
                  className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 flex items-center gap-2"
                  onClick={rec.start}
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
                  </svg>
                  Start Recording
                </button>
              )}

              {rec.recording && !rec.paused && (
                <>
                  <button
                    className="px-4 py-2 rounded bg-yellow-600 text-white hover:bg-yellow-700"
                    onClick={rec.pause}
                  >
                    Pause
                  </button>
                  <button
                    className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
                    onClick={rec.stop}
                  >
                    Stop Recording
                  </button>
                </>
              )}

              {rec.recording && rec.paused && (
                <>
                  <button
                    className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700"
                    onClick={rec.resume}
                  >
                    Resume
                  </button>
                  <button
                    className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
                    onClick={rec.stop}
                  >
                    Stop Recording
                  </button>
                </>
              )}

              {!rec.recording && totalBlob && (
                <button
                  className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
                  onClick={() => {
                    rec.reset();
                    setTitle('');
                    setDescription('');
                    setError(null);
                  }}
                >
                  Record Again
                </button>
              )}
            </div>

            {/* Recording Timer */}
            {rec.recording && (
              <div className="text-center">
                <div className={`text-2xl font-mono font-bold ${rec.duration >= 780 ? 'text-red-600 animate-pulse' : 'text-gray-900'}`}>
                  {Math.floor(rec.duration / 60)}:{(rec.duration % 60).toString().padStart(2, '0')} / 15:00
                </div>
                <div className="text-sm text-gray-600 mt-1">
                  {rec.paused ? 'Paused' : 'Recording... '}
                </div>
                <div className="text-xs text-gray-500 mt-1">Maximum recording length: 15 minutes</div>
              </div>
            )}

            {/* Audio Preview */}
            {!rec.recording && totalBlob && (
              <div className="mt-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">Preview Recording:</label>
                <audio
                  controls
                  className="w-full"
                  src={URL.createObjectURL(totalBlob)}
                />
              </div>
            )}
          </div>
        )}

        {/* Title and Description Form - show after recording or when unsupported fallback */}
        {(!rec.supported || totalBlob) && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title<span className="text-red-500">*</span>
              </label>
              <input
                className="w-full px-3 py-2 border rounded"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description (optional)
              </label>
              <textarea
                className="w-full px-3 py-2 border rounded"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                rows={3}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
