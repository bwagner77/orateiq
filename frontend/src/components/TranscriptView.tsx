type Props = {
  transcript: { text: string; wordCount: number; confidence: number };
};

export default function TranscriptView({ transcript }: Props) {
  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Transcript</h2>
        <div className="text-sm text-gray-600">
          <span>{transcript.wordCount} words</span>
          <span className="ml-4">{(transcript.confidence * 100).toFixed(1)}% confidence</span>
        </div>
      </div>
      <div className="border-t pt-4">
        <div className="text-gray-800 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
          {transcript.text}
        </div>
      </div>
    </div>
  );
}
