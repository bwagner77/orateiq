type Props = { status: string };

export default function StatusBadge({ status }: Props) {
  const map: Record<string, { text: string; classes: string }> = {
    staging: { text: 'Staging', classes: 'bg-gray-100 text-gray-800' },
    uploaded: { text: 'Uploaded', classes: 'bg-gray-100 text-gray-800' },
    transcribing: { text: 'Transcribing', classes: 'bg-yellow-100 text-yellow-800' },
    analyzing: { text: 'Analyzing', classes: 'bg-yellow-100 text-yellow-800' },
    generating_feedback: { text: 'Generating Feedback', classes: 'bg-yellow-100 text-yellow-800' },
    feedback_ready: { text: 'Ready', classes: 'bg-green-100 text-green-800' },
    failed: { text: 'Failed', classes: 'bg-red-100 text-red-800' },
    archived: { text: 'Archived', classes: 'bg-gray-100 text-gray-600' },
  };
  const cfg = map[status] || { text: status, classes: 'bg-gray-100 text-gray-800' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.classes}`}>
      {cfg.text}
    </span>
  );
}
