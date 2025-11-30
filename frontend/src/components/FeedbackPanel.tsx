export type AIFeedback = {
  overallScore?: number;
  pacingScore?: number;
  toneScore?: number;
  clarityScore?: number;
  sentimentScore?: number;
  languageComplexity?: number;
  comments?: string;
  strengths?: string[];
  improvements?: string[];
  recommendations?: string[];
  modelVersion?: string;
  generatedAt?: string;
  error?: string | null;
};

type Props = { feedback?: AIFeedback | null; mode?: 'practice' | 'evaluation'; loading?: boolean };

function ScoreCard({ label, score }: { label: string; score: number }) {
  return (
    <div className="bg-white rounded-md p-4 shadow-sm text-center">
      <div className="text-2xl font-bold text-blue-600">{score.toFixed(1)}</div>
      <div className="text-gray-600 mt-1">{label}</div>
    </div>
  );
}

export default function FeedbackPanel({ feedback, mode = 'practice', loading }: Props) {
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" data-testid="feedback-skeleton">
        <div className="h-24 bg-gray-200 rounded" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 bg-gray-200 rounded" />
          ))}
        </div>
        <div className="h-32 bg-gray-200 rounded" />
        <div className="h-32 bg-gray-200 rounded" />
        <div className="h-32 bg-gray-200 rounded" />
      </div>
    );
  }

  if (!feedback) {
    return <div className="text-gray-600">Feedback not available.</div>;
  }

  if (feedback.error) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-md p-4">
        <div className="font-medium mb-1">AI feedback is temporarily unavailable.</div>
        <div className="text-sm">Your speech analysis is still available above.</div>
      </div>
    );
  }

  const headerColor = mode === 'evaluation' ? 'text-purple-600' : 'text-blue-600';
  const improvHeader = mode === 'evaluation' ? 'text-blue-700' : 'text-yellow-700';
  const tipsHeader = mode === 'evaluation' ? 'text-gray-800' : 'text-blue-700';

  const overall = feedback.overallScore ?? 0;
  const pacing = feedback.pacingScore ?? 0;
  const tone = feedback.toneScore ?? 0;
  const clarity = feedback.clarityScore ?? 0;
  const sentiment = feedback.sentimentScore ?? 0;
  const complexity = feedback.languageComplexity ?? 0;

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-md p-6 shadow-sm">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <div className={`text-6xl font-bold ${headerColor}`}>{overall.toFixed(1)}</div>
            <div className="text-gray-600 mt-2">Overall Score</div>
            {(feedback.modelVersion || feedback.generatedAt) && (
              <div className="text-xs text-gray-500 mt-2">
                {feedback.modelVersion && <span>Model: {feedback.modelVersion}</span>}
                {feedback.modelVersion && feedback.generatedAt && <span> · </span>}
                {feedback.generatedAt && (
                  <span>Generated: {new Date(feedback.generatedAt).toLocaleString()}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <ScoreCard label="Pacing" score={pacing} />
        <ScoreCard label="Tone" score={tone} />
        <ScoreCard label="Clarity" score={clarity} />
        <ScoreCard label="Sentiment" score={(sentiment + 1) * 5} />
        <ScoreCard label="Complexity" score={complexity} />
      </div>

      <div className="bg-white rounded-md p-6 shadow-sm">
        <h2 className={`text-xl font-semibold mb-4 ${mode === 'evaluation' ? 'text-gray-900' : 'text-gray-800'}`}>Comments</h2>
        <p className="text-gray-700 whitespace-pre-wrap">{feedback.comments}</p>
      </div>

      <div className="bg-white rounded-md p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4 text-green-700">Strengths</h2>
        <ul className="space-y-2">
          {(feedback.strengths || []).map((s, i) => (
            <li key={i} className="flex items-start">
              <span className="text-green-600 mr-2">✓</span>
              {s}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-md p-6 shadow-sm">
        <h2 className={`text-xl font-semibold mb-4 ${improvHeader}`}>Areas for Improvement</h2>
        <ul className="space-y-2">
          {(feedback.improvements || []).map((i, idx) => (
            <li key={idx} className="flex items-start">
              <span className="text-yellow-600 mr-2">!</span>
              {i}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-md p-6 shadow-sm">
        <h2 className={`text-xl font-semibold mb-4 ${tipsHeader}`}>Recommendations</h2>
        <ul className="space-y-2">
          {(feedback.recommendations || []).map((r, i) => (
            <li key={i} className="flex items-start">
              <span className="text-blue-600 mr-2">→</span>
              {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
