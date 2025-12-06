import { useEffect, useMemo, useState, KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import UploadModal from '../components/UploadModal';
import RecordingModal from '../components/RecordingModal';
import { listSpeeches, Speech, restoreSpeech, deleteSpeech } from '../api/speeches';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import ErrorMessage from '../components/ErrorMessage';
import Modal from '../components/Modal';

export default function Dashboard() {
  const [isUploadOpen, setUploadOpen] = useState(false);
  const [isRecordOpen, setRecordOpen] = useState(false);
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [items, setItems] = useState<Speech[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [showDeleted, setShowDeleted] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    listSpeeches(token, { page, limit, includeDeleted: showDeleted })
      .then((res) => {
        if (!mounted) return;
        setItems(res.speeches || []);
        setTotalPages(res.pagination?.totalPages || 1);
        setError(null);
      })
      .catch((err) => setError(err?.message || 'Failed to load speeches'))
      .finally(() => setLoading(false));
    return () => {
      mounted = false;
    };
  }, [page, limit, token, showDeleted]);

  const handleDeleteRequest = (id: string) => {
    setConfirmDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      await deleteSpeech(token, confirmDeleteId);
      const updated = await listSpeeches(token, { page, limit, includeDeleted: showDeleted });
      setItems(updated.speeches || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to delete');
    } finally {
      setConfirmDeleteId(null);
    }
  };

  const cancelDelete = () => setConfirmDeleteId(null);

  return (
    <div className="min-h-screen bg-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <button
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium shadow-sm w-full sm:w-auto"
              onClick={() => setRecordOpen(true)}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3a3 3 0 00-3 3v6a3 3 0 106 0V6a3 3 0 00-3-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 13v1a5 5 0 0010 0v-1" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v3" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8" />
              </svg>
              Record Speech
            </button>
            <button
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-600 text-white rounded-md hover:bg-slate-700 transition-colors font-medium shadow-sm w-full sm:w-auto"
              onClick={() => setUploadOpen(true)}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v14" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7 7 7" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 21h14" />
              </svg>
              Upload Speech
            </button>
          </div>
          {!loading && !error && (
            <label className="flex items-center text-sm text-gray-700 gap-2 whitespace-nowrap">
              <input
                type="checkbox"
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                checked={showDeleted}
                onChange={(e) => { setPage(1); setShowDeleted(e.target.checked); }}
              />
              Show Deleted
            </label>
          )}
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        {/* Show Deleted toggle should be visible whenever user potentially has speeches (active or deleted). */}
        {/* Show Deleted handled in actions bar above */}
        {loading && <Loading label="Loading your speeches…" />}
        {error && <ErrorMessage message={error} />}
        {!loading && !error && items.length === 0 && (
          <EmptyState
            title={showDeleted ? 'No deleted speeches' : 'No speeches yet'}
            message={showDeleted ? 'Deleted speeches will appear here until retention expires.' : 'Upload or record a speech to get started.'}
            actionLabel={!showDeleted ? 'Upload Speech' : undefined}
            onAction={!showDeleted ? () => setUploadOpen(true) : undefined}
          />
        )}
        {!loading && !error && items.length > 0 && (
          <div className="space-y-3">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 auto-rows-fr items-stretch">
              {items.map((sp) => {
                const onCardKey = (e: KeyboardEvent<HTMLLIElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/speeches/${sp.id}`);
                  }
                };
                return (
                  <li
                    key={sp.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`Open speech ${sp.title}`}
                    onKeyDown={onCardKey}
                    onClick={() => navigate(`/speeches/${sp.id}`)}
                    className="p-5 rounded-md bg-white shadow hover:shadow-lg hover:ring-2 hover:ring-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-300 cursor-pointer transition h-full flex flex-col min-h-[180px]"
                  >
                    <div className="flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between w-full">
                        <div className="flex-1">
                          <div className="text-xl font-semibold text-gray-900 mb-1 line-clamp-1">{sp.title}</div>
                          <div className="flex flex-wrap gap-3 text-xs text-gray-500 mb-2">
                            <span>{new Date(sp.createdAt).toLocaleDateString()}</span>
                            {sp['audioMetadata']?.duration && <span>{Math.round((sp['audioMetadata'] as any).duration / 60)}m</span>}
                            {sp['mode'] && <span className="capitalize">{sp['mode']}</span>}
                          </div>
                        </div>
                        <div className="shrink-0">
                          <span className="inline-block px-2 py-1 rounded-full text-xs font-medium capitalize bg-gray-100 text-gray-700 border border-gray-200">{sp.status.replaceAll('_', ' ')}</span>
                        </div>
                      </div>
                      {sp['description'] && <p className="text-sm text-gray-600 line-clamp-3">{sp['description']}</p>}
                      <div className="mt-auto flex items-center justify-end gap-3 w-full">
                        {!sp['isDeleted'] && (
                          <button
                            aria-label="Delete"
                            className="inline-flex items-center justify-center w-11 h-11 rounded-md text-slate-600 hover:bg-slate-50 transition"
                            onClick={async (e) => {
                              e.stopPropagation();
                              handleDeleteRequest(sp.id);
                            }}
                          >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                              <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        )}
                        {sp['isDeleted'] && (
                          <button
                            aria-label="Restore"
                            className="inline-flex items-center justify-center w-11 h-11 rounded-md text-slate-600 hover:bg-slate-50 transition"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await restoreSpeech(token, sp.id);
                                setItems((prev) => prev.map((x) => x.id === sp.id ? { ...x, isDeleted: false } as any : x));
                              } catch (err: any) {
                                alert(err?.message || 'Restore failed');
                              }
                            }}
                          >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M3 12a9 9 0 1 0 9-9" />
                              <polyline points="3 3 3 12 12 12" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between">
              <button
                className="w-10 h-10 rounded-full bg-slate-600 text-white hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <div className="text-sm text-gray-600">Page {page} of {totalPages}</div>
              <button
                className="w-10 h-10 rounded-full bg-slate-600 text-white hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </main>

      {isUploadOpen && (
        <UploadModal
          onClose={() => setUploadOpen(false)}
          onSuccess={(id) => {
            setUploadOpen(false);
            navigate(`/speeches/${id}`);
          }}
        />
      )}
      {isRecordOpen && (
        <RecordingModal
          open={isRecordOpen}
          onClose={() => setRecordOpen(false)}
          onSuccess={(id) => {
            setRecordOpen(false);
            navigate(`/speeches/${id}`);
          }}
        />
      )}
      {/* Delete confirmation modal */}
      <Modal open={!!confirmDeleteId} onClose={cancelDelete} title="Delete Recording">
        <div className="space-y-4">
          <p className="text-gray-700">Are you sure you want to delete this recording? This action cannot be undone.</p>
          <div className="flex justify-end gap-3">
            <button className="px-4 py-2 bg-gray-200 text-gray-800 rounded" onClick={cancelDelete}>Cancel</button>
            <button className="px-4 py-2 bg-red-600 text-white rounded" onClick={confirmDelete}>Delete</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
