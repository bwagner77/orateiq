type Props = { title: string; message: string; actionLabel?: string; onAction?: () => void };

export default function EmptyState({ title, message, actionLabel, onAction }: Props) {
  return (
    <div className="border border-dashed border-gray-300 rounded-lg p-8 text-center bg-white">
      <h2 className="text-lg font-semibold text-gray-800 mb-2">{title}</h2>
      <p className="text-gray-600 mb-4">{message}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
