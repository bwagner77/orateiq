import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UploadModal from '../components/UploadModal';

export default function Dashboard() {
  const [isUploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();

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
        <div className="text-gray-600">Your recordings will appear here after upload.</div>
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
