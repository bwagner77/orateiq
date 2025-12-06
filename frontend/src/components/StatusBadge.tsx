type Props = { status: string };

const STATUS_MAP: Record<string, { text: string; classes: string; icon?: string }> = {
  uploaded: { text: 'Uploaded', classes: 'bg-gray-100 text-gray-800', icon: '⬆' },
  transcribing: { text: 'Transcribing', classes: 'bg-yellow-100 text-yellow-800', icon: '✍' },
  analyzing: { text: 'Analyzing', classes: 'bg-yellow-100 text-yellow-800', icon: '📊' },
  generating_feedback: { text: 'Generating Feedback', classes: 'bg-yellow-100 text-yellow-800', icon: '🤖' },
  feedback_ready: { text: 'Ready', classes: 'bg-green-100 text-green-800', icon: '✅' },
  failed: { text: 'Failed', classes: 'bg-red-100 text-red-800', icon: '⚠' },
  archived: { text: 'Archived', classes: 'bg-gray-100 text-gray-600', icon: '🗄' },
  staging: { text: 'Staging', classes: 'bg-gray-100 text-gray-800', icon: '⏳' },
};

export default function StatusBadge({ status }: Props) {
  const cfg = STATUS_MAP[status] || { text: status, classes: 'bg-gray-100 text-gray-800', icon: '•' };
  return (
    <span data-testid="status-badge" className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold ${cfg.classes}`}>
      {cfg.icon && <span aria-hidden="true" className="text-base leading-none">{cfg.icon}</span>}
      <span>{cfg.text}</span>
    </span>
  );
}

export { STATUS_MAP };
