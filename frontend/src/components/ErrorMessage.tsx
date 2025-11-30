type Props = { message: string };
export default function ErrorMessage({ message }: Props) {
  return (
    <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded p-3 text-sm">
      {message}
    </div>
  );
}
