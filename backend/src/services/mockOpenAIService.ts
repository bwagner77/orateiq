import { withCorrelationId } from '../utils/logger';

export type AIFeedbackData = {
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

export async function generateStructuredFeedback(
  input: {
    mode: 'practice' | 'evaluation';
    transcriptText: string;
    metrics: { durationSec: number; wordCount: number; speechRate: number; fillerWordCount: number; pauseCount: number; averageConfidence: number };
    correlationId?: string;
  }
): Promise<{ feedback: AIFeedbackData; model: string }>{
  const logger = withCorrelationId(input.correlationId);
  const baseScore = input.mode === 'evaluation' ? 6.5 : 7.5;
  const pacing = Math.max(0, Math.min(10, 8 - Math.abs((input.metrics.speechRate || 140) - 140) / 20));
  const clarity = 7.8;
  const tone = input.mode === 'evaluation' ? 6.8 : 7.2;
  const sentiment = 0.2;
  const complexity = 6.5;
  const overall = Number(((baseScore + pacing + clarity + tone) / 4).toFixed(1));

  const comments = input.mode === 'evaluation'
    ? 'Clear delivery with room for pacing improvements. Consider tightening transitions and varying tone to emphasize key points.'
    : 'Great practice! Your delivery is clear and engaging. Keep refining pacing and add vocal variety to highlight your key messages.';

  const strengths = [
    'Clear articulation',
    'Logical structure',
    'Good audience engagement'
  ];
  const improvements = [
    'Reduce filler words',
    'Smoothen transitions',
    'Add vocal variety'
  ];
  const recommendations = [
    'Practice with timed segments',
    'Underline key phrases for emphasis',
    'Record and review pacing across sections'
  ];

  const feedback: AIFeedbackData = {
    overallScore: overall,
    pacingScore: Number(pacing.toFixed(1)),
    toneScore: tone,
    clarityScore: clarity,
    sentimentScore: sentiment,
    languageComplexity: complexity,
    comments,
    strengths,
    improvements,
    recommendations,
  };
  logger.info({ mode: input.mode }, 'MockOpenAI: generated feedback');
  return { feedback, model: 'mock-openai-local' };
}
