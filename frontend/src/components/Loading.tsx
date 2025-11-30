type Props = { label?: string };
export default function Loading({ label = 'Loading…' }: Props) {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-gray-600">
      <span className="animate-spin inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full" />
      <span>{label}</span>
    </div>
  );
}
