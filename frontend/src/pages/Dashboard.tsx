import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UploadModal from '../components/UploadModal';
import { listSpeeches, Speech } from '../api/speeches';

export default function Dashboard() {
  const [isUploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const [items, setItems] = useState<Speech[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    listSpeeches(token, { page, limit })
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
  }, [page, limit, token]);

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
        {loading && <div className="text-gray-600">Loading your speeches…</div>}
        {error && <div className="text-red-600">{error}</div>}
        {!loading && !error && items.length === 0 && (
          <div className="text-gray-600">Your recordings will appear here after upload.</div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="space-y-3">
            <ul className="divide-y bg-white rounded-lg shadow-sm">
              {items.map((sp) => (
                <li
                  key={sp.id}
                  className="p-4 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                  onClick={() => navigate(`/speeches/${sp.id}`)}
                >
                  <div>
                    <div className="font-medium text-gray-900">{sp.title}</div>
                    <div className="text-sm text-gray-500">{new Date(sp.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="text-sm text-gray-700 capitalize">{sp.status.replaceAll('_', ' ')}</div>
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
