type Feedback = {
  overallScore: number;
  pacingScore: number;
  toneScore: number;
  clarityScore: number;
  sentimentScore: number;
  languageComplexity: number;
  comments: string;
  strengths: string[];
  improvements: string[];
  recommendations: string[];
};

type Props = { feedback: Feedback };

function ScoreCard({ label, score }: { label: string; score: number }) {
  return (
    <div className="bg-white rounded-lg p-4 shadow-sm text-center">
      <div className="text-2xl font-bold text-blue-600">{score.toFixed(1)}</div>
      <div className="text-gray-600 mt-1">{label}</div>
    </div>
  );
}

export default function FeedbackPanel({ feedback }: Props) {
  return (
    <div className="space-y-8">
      <div className="bg-white rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <div className="text-6xl font-bold text-blue-600">{feedback.overallScore.toFixed(1)}</div>
            <div className="text-gray-600 mt-2">Overall Score</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <ScoreCard label="Pacing" score={feedback.pacingScore} />
        <ScoreCard label="Tone" score={feedback.toneScore} />
        <ScoreCard label="Clarity" score={feedback.clarityScore} />
        <ScoreCard label="Sentiment" score={(feedback.sentimentScore + 1) * 5} />
        <ScoreCard label="Complexity" score={feedback.languageComplexity} />
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Comments</h2>
        <p className="text-gray-700 whitespace-pre-wrap">{feedback.comments}</p>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4 text-green-700">Strengths</h2>
        <ul className="space-y-2">
          {feedback.strengths.map((s, i) => (
            <li key={i} className="flex items-start">
              <span className="text-green-600 mr-2">✓</span>
              {s}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4 text-yellow-700">Areas for Improvement</h2>
        <ul className="space-y-2">
          {feedback.improvements.map((i, idx) => (
            <li key={idx} className="flex items-start">
              <span className="text-yellow-600 mr-2">!</span>
              {i}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm">
        <h2 className="text-xl font-semibold mb-4 text-blue-700">Recommendations</h2>
        <ul className="space-y-2">
          {feedback.recommendations.map((r, i) => (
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
