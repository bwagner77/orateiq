import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';

export interface RecordingCardProps {
  speech: {
    id: string;
    title: string;
    status: string;
    createdAt: string;
    audioMetadata?: {
      duration: number;
    } | null;
    speechAnalysis?: {
      speechRate?: number;
      fillerWordCount?: number;
    } | null;
  };
  onDelete: (id: string) => void;
}

function formatSeconds(total: number | undefined | null) {
  if (!total || total <= 0) return '—';
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function RecordingCard({ speech, onDelete }: RecordingCardProps) {
  const created = useMemo(() => {
    try {
      return new Date(speech.createdAt).toLocaleString();
    } catch {
      return speech.createdAt;
    }
  }, [speech.createdAt]);

  const duration = speech.audioMetadata?.duration ?? null;
  const speechRate = speech.speechAnalysis?.speechRate ?? undefined;
  const fillerCount = speech.speechAnalysis?.fillerWordCount ?? undefined;

  const getBorderColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'ready':
      case 'complete':
        return 'border-l-blue-500';
      case 'processing':
      case 'transcribing':
      case 'analyzing':
        return 'border-l-yellow-500';
      case 'uploaded':
      case 'pending':
        return 'border-l-gray-400';
      case 'failed':
      case 'error':
        return 'border-l-red-500';
      default:
        return 'border-l-gray-300';
    }
  };

  return (
    <div className={`border rounded-md p-4 bg-white shadow-sm border-l-4 min-h-[180px] h-full flex flex-col ${getBorderColor(speech.status)}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Link to={`/speeches/${speech.id}`} className="font-medium text-blue-600 hover:underline truncate">
            {speech.title}
          </Link>
          <StatusBadge status={speech.status} />
        </div>
        <div className="text-sm text-gray-600">
          <span>Created: {created}</span>
          <span className="mx-2">•</span>
          <span>Duration: {formatSeconds(duration)}</span>
        </div>
        <div className="text-sm text-gray-700 mt-2 flex flex-wrap gap-4">
          <div>
            <span className="text-gray-500">Speech rate:</span>{' '}
            <span>{speechRate !== undefined ? `${speechRate} wpm` : '—'}</span>
          </div>
          <div>
            <span className="text-gray-500">Filler words:</span>{' '}
            <span>{fillerCount !== undefined ? fillerCount : '—'}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Link to={`/speeches/${speech.id}`} className="inline-flex items-center justify-center px-3 h-9 border rounded hover:bg-gray-50">
          View
        </Link>
        <button
          type="button"
          aria-label="Delete"
          className="inline-flex items-center justify-center w-11 h-11 rounded-md text-slate-600 hover:bg-slate-50 transition"
          onClick={(e) => { e.stopPropagation(); onDelete(speech.id); }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
            <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}
