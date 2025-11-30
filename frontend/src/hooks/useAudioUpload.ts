import { useCallback, useState } from 'react';
import { uploadSpeech, Speech } from '../api/speeches';

export type UploadState = 'idle' | 'uploading' | 'success' | 'error';

export function useAudioUpload(token: string) {
  const [state, setState] = useState<UploadState>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Speech | null>(null);

  const reset = useCallback(() => {
    setState('idle');
    setProgress(0);
    setError(null);
    setResult(null);
  }, []);

  const upload = useCallback(
    async (file: File, metadata: { title: string; description?: string; mode?: 'practice' | 'evaluation' }) => {
      setState('uploading');
      setProgress(0);
      setError(null);
      setResult(null);
      try {
        const speech = await uploadSpeech(token, file, metadata, (pct) => setProgress(pct));
        setResult(speech);
        setState('success');
        return speech;
      } catch (err: any) {
        const message = err?.response?.data?.error?.message || err?.message || 'Upload failed';
        setError(message);
        setState('error');
        throw new Error(message);
      }
    },
    [token]
  );

  return { upload, uploading: state === 'uploading', progress, error, reset, state, result };
}
