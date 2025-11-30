import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UploadModal from '../components/UploadModal';
import { listSpeeches, Speech, restoreSpeech, deleteSpeech } from '../api/speeches';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import ErrorMessage from '../components/ErrorMessage';

export default function Dashboard() {
  const [isUploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [items, setItems] = useState<Speech[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [showDeleted, setShowDeleted] = useState(false);
  const [totalPages, setTotalPages] = useState(1);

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

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">OrateIQ — My Speeches</h1>
          <div className="flex gap-3">
            <button
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
              onClick={() => setUploadOpen(true)}
            >
              Upload File
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
            <div className="flex items-center justify-end mb-2">
              <label className="flex items-center text-sm text-gray-700 gap-2">
                <input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} /> Show Deleted
              </label>
            </div>
            <ul className="divide-y bg-white rounded-lg shadow-sm">
              {items.map((sp) => (
                <li
                  key={sp.id}
                  className="p-4 hover:bg-gray-50 flex items-center justify-between"
                >
                  <div>
                    <div className="font-medium text-gray-900">{sp.title}</div>
                    <div className="text-sm text-gray-500">{new Date(sp.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-sm text-gray-700 capitalize cursor-pointer" onClick={() => navigate(`/speeches/${sp.id}`)}>{sp.status.replaceAll('_', ' ')}</div>
                    {!sp['isDeleted'] && (
                      <button
                        className="text-xs px-2 py-1 rounded bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
                        onClick={async () => {
                          if (!window.confirm('Delete this speech?')) return;
                          try { await deleteSpeech(token, sp.id); setItems((prev) => prev.filter((x) => x.id !== sp.id)); } catch (e: any) { alert(e?.message || 'Delete failed'); }
                        }}
                      >Delete</button>
                    )}
                    {sp['isDeleted'] && (
                      <button
                        className="text-xs px-2 py-1 rounded bg-green-50 text-green-700 border border-green-200 hover:bg-green-100"
                        onClick={async () => {
                          try { await restoreSpeech(token, sp.id); setItems((prev) => prev.map((x) => x.id === sp.id ? { ...x, isDeleted: false } as any : x)); } catch (e: any) { alert(e?.message || 'Restore failed'); }
                        }}
                      >Restore</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between">
              <button
                className="px-3 py-1 rounded border disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <div className="text-sm text-gray-600">Page {page} of {totalPages}</div>
              <button
                className="px-3 py-1 rounded border disabled:opacity-50"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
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
    </div>
  );
}
