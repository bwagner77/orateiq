import { useCallback, useEffect, useRef, useState } from 'react';

export type UseRecorderOptions = {
  maxDurationSeconds?: number;
  onDataAvailable?: (chunk: Blob) => void;
  onStop?: (chunks: Blob[]) => void;
};

export type UseRecorder = {
  supported: boolean;
  recording: boolean;
  paused: boolean;
  duration: number;
  audioChunks: Blob[];
  start: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
};

export function useRecorder(options: UseRecorderOptions = {}): UseRecorder {
  const [supported] = useState<boolean>(typeof window !== 'undefined' && 'MediaRecorder' in window);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null); // interval id

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    if (!supported) throw new Error('Recording not supported');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    let mimeType = 'audio/webm';
    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
    // Allow browser to choose if wav unsupported
    const mr = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = mr;

    // Reset state
    setAudioChunks([]);
    setDuration(0);

    // Local ref array to avoid stale closure issues in onstop
    const chunksRef: Blob[] = [];

    mr.ondataavailable = (e: BlobEvent) => {
      if (e.data && e.data.size > 0) {
        chunksRef.push(e.data);
        setAudioChunks((prev) => {
          const next = [...prev, e.data];
          options.onDataAvailable?.(e.data);
          return next;
        });
      }
    };
    mr.onstop = () => {
      options.onStop?.(chunksRef);
    };

    mr.start(250);
    setRecording(true);
    setPaused(false);

    // Clear any existing timer and start a fresh one
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000) as unknown as number;
  }, [clearTimer, options, supported]);

  const pause = useCallback(() => {
    if (!recording || paused) return;
    try { mediaRecorderRef.current?.pause(); } catch {}
    setPaused(true);
  }, [paused, recording]);

  const resume = useCallback(() => {
    if (!recording || !paused) return;
    try { mediaRecorderRef.current?.resume(); } catch {}
    setPaused(false);
  }, [paused, recording]);

  const stop = useCallback(() => {
    clearTimer();
    try { mediaRecorderRef.current?.stop(); } catch {}
    streamRef.current?.getTracks().forEach((t) => t.stop());
    mediaRecorderRef.current = null;
    streamRef.current = null;
    setRecording(false);
    setPaused(false);
  }, [clearTimer]);

  const reset = useCallback(() => {
    if (mediaRecorderRef.current && recording) {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    mediaRecorderRef.current = null;
    streamRef.current = null;
    clearTimer();
    setRecording(false);
    setPaused(false);
    setDuration(0);
    setAudioChunks([]);
  }, [clearTimer, recording]);

  useEffect(() => {
    if (options.maxDurationSeconds && recording && duration >= options.maxDurationSeconds) {
      stop();
    }
  }, [duration, options.maxDurationSeconds, recording, stop]);

  return { supported, recording, paused, duration, audioChunks, start, pause, resume, stop, reset };
}
