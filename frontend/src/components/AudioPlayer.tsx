import { useEffect, useMemo, useRef, useState } from 'react';
import { getAudioUrl } from '../api/speeches';
import { formatDuration } from '../utils/formatDuration';

type Props = { speechId: string };

export default function AudioPlayer({ speechId }: Props) {
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let mounted = true;
    getAudioUrl(token, speechId)
      .then((res) => {
        if (!mounted) return;
        setAudioUrl(res.url);
      })
      .catch(() => {
        setAudioUrl(null);
      });
    return () => {
      mounted = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [token, speechId]);

  useEffect(() => {
    if (!audioUrl) return;
    const el = new Audio(audioUrl);
    audioRef.current = el;
    const onTime = () => setCurrentTime(el.currentTime);
    const onDur = () => setDuration(el.duration || 0);
    const onEnded = () => setPlaying(false);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('durationchange', onDur);
    el.addEventListener('ended', onEnded);
    return () => {
      el.pause();
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('durationchange', onDur);
      el.removeEventListener('ended', onEnded);
    };
  }, [audioUrl]);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play();
      setPlaying(true);
    }
  };

  const onSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el) return;
    const t = Number(e.target.value);
    el.currentTime = t;
    setCurrentTime(t);
  };

  if (!audioUrl) return null;

  return (
    <div className="bg-white rounded-md p-4 shadow-sm flex items-center gap-4 mb-6">
      <button
        onClick={toggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-blue-300 transition"
      >
        {playing ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="6" y="5" width="4" height="14" fill="white" rx="1" />
            <rect x="14" y="5" width="4" height="14" fill="white" rx="1" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M8 5v14l11-7L8 5z" fill="white" />
          </svg>
        )}
      </button>
      <input
        type="range"
        className="flex-1"
        min={0}
        max={isFinite(duration) && duration > 0 ? duration : 0}
        value={currentTime}
        onChange={onSeek}
        aria-label="Seek audio"
      />
      <span className="text-sm text-gray-600">
        {formatDuration(Math.round(currentTime))} / {formatDuration(Math.round(duration || 0))}
      </span>
    </div>
  );
}
