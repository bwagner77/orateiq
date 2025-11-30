import { useCallback, useMemo, useState } from 'react';
import { useAudioUpload } from '../hooks/useAudioUpload';

type Props = {
  onClose: () => void;
  onSuccess?: (speechId: string) => void;
};

export default function UploadModal({ onClose, onSuccess }: Props) {
  const token = useMemo(() => localStorage.getItem('authToken') || '', []);
  const { upload, uploading, progress, error, reset } = useAudioUpload(token);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<'practice' | 'evaluation' | ''>('');
  const [description, setDescription] = useState('');

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title) return;
    try {
      const speech = await upload(file, { title, description: description || undefined, mode: (mode as any) || undefined });
      onSuccess?.(speech.id);
    } catch {
      // error handled in hook state
    }
  };

  const close = () => {
    reset();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-md shadow-xl w-full max-w-xl">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold">Upload Recording</h2>
          <button className="text-gray-500 hover:text-gray-700" onClick={close}>✕</button>
        </div>

        <form className="p-6 space-y-4" onSubmit={onSubmit}>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className="border-2 border-dashed rounded-md p-6 text-center text-gray-600 hover:bg-gray-50"
          >
            <p className="mb-2">Drag and drop your audio file here</p>
            <p className="text-sm text-gray-500">or</p>
            <label className="inline-block mt-2 px-4 py-2 bg-blue-600 text-white rounded-md cursor-pointer">
              Choose File
              <input type="file" accept=".wav,audio/wav,audio/x-wav" className="hidden" onChange={onFileChange} />
            </label>
            {file && <p className="mt-3 text-sm text-gray-700">Selected: {file.name}</p>}
            <p className="mt-2 text-xs text-gray-500">Only WAV files are supported.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title <span className="text-red-600" aria-hidden="true">*</span></label>
            <input
              type="text"
              className="w-full border rounded-md px-3 py-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="E.g., Team presentation practice"
              maxLength={200}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mode <span className="text-gray-500">(optional)</span></label>
              <select
                className="w-full border rounded-md px-3 py-2"
                value={mode}
                onChange={(e) => setMode(e.target.value as any)}
              >
                <option value="">Choose...</option>
                <option value="practice">Practice</option>
                <option value="evaluation">Evaluation</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
              />
            </div>
          </div>

          {uploading && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-gray-700">Uploading...</span>
                <span className="text-sm text-gray-700">{progress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}

          {error && <div className="text-sm text-red-600">{error}</div>}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="px-4 py-2 bg-gray-200 rounded-md" onClick={close}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || !title || uploading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
