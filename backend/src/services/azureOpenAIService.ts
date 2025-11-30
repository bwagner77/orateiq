import { withCorrelationId } from '../utils/logger';
import * as mockAI from './mockOpenAIService';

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

type ChatOptions = {
  temperature?: number;
  maxTokens?: number;
  model?: string; // For Azure this maps to deployment name; env can override
  correlationId?: string;
  responseAsJson?: boolean; // when true, request JSON object response
};

export async function chatCompletions(
  systemPrompt: string,
  userPrompt: string,
  opts: ChatOptions = {}
): Promise<{ content: string; model: string }>
{
  const logger = withCorrelationId(opts.correlationId);
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_KEY;
  const deployment = opts.model || process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o-mini';
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-02-15-preview';
  if (!endpoint || !apiKey || String(process.env.USE_LOCAL_MOCKS || '').toLowerCase() === 'true') {
    logger.warn({}, 'OpenAI: using LOCAL mock chat');
    // Emulate the ChatCompletions shape using the mock generator
    const { feedback, model } = await mockAI.generateStructuredFeedback({
      mode: 'practice',
      transcriptText: '',
      metrics: { durationSec: 0, wordCount: 0, speechRate: 0, fillerWordCount: 0, pauseCount: 0, averageConfidence: 0 },
      correlationId: opts.correlationId,
    });
    return { content: JSON.stringify(feedback), model };
  }

  const url = `${endpoint.replace(/\/$/, '')}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;

  const body: any = {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.7,
    max_tokens: typeof opts.maxTokens === 'number' ? opts.maxTokens : 2000,
  };

  if (opts.responseAsJson) {
    body.response_format = { type: 'json_object' };
  }

  const fetchFn: any = (globalThis as any).fetch;
  if (!fetchFn) {
    logger.error({}, 'Global fetch not available');
    throw new Error('Fetch API not available in runtime');
  }

  const res = await fetchFn(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    logger.error({ status: res.status, text }, 'OpenAI request failed');
    throw new Error(`OpenAI request failed (${res.status})`);
  }

  const data = (await res.json()) as any;
  const content = data?.choices?.[0]?.message?.content ?? '';
  const model = data?.model || deployment;
  if (!content) {
    logger.error({}, 'OpenAI: empty content');
    throw new Error('OpenAI returned empty content');
  }
  return { content, model };
}

export function buildPracticePrompt(input: {
  transcriptText: string;
  metrics: { durationSec: number; wordCount: number; speechRate: number; fillerWordCount: number; pauseCount: number; averageConfidence: number };
}): { system: string; user: string } {
  const system = 'You are an expert speech coach. Provide balanced, actionable feedback as JSON.';
  const user = `Analyze this speech and return ONLY a JSON object (no extra text) with the required fields.

Transcript:\n${input.transcriptText}

Metrics:
- Duration: ${Math.round(input.metrics.durationSec / 60)} minutes
- Word count: ${input.metrics.wordCount}
- Speech rate: ${input.metrics.speechRate.toFixed(1)} wpm (ideal 120-160)
- Filler words: ${input.metrics.fillerWordCount}
- Pauses: ${input.metrics.pauseCount}
- Confidence: ${(input.metrics.averageConfidence * 100).toFixed(0)}%

Required JSON Shape:
{
  "overallScore": 0-10,
  "pacingScore": 0-10,
  "toneScore": 0-10,
  "clarityScore": 0-10,
  "sentimentScore": -1..1,
  "languageComplexity": 0-10,
  "comments": "150-300 words",
  "strengths": [3-5 strings],
  "improvements": [3-5 strings],
  "recommendations": [3-5 strings]
}`;
  return { system, user };
}

export function buildEvaluationPrompt(input: {
  transcriptText: string;
  metrics: { durationSec: number; wordCount: number; speechRate: number; fillerWordCount: number; pauseCount: number; averageConfidence: number };
}): { system: string; user: string } {
  const system = 'You are a rigorous evaluator. Provide concise, structured feedback as JSON only.';
  const user = `Evaluate this speech transcript and return ONLY a JSON object with numeric scores and brief bullet points.

Transcript:\n${input.transcriptText}

Metrics:
- Duration: ${Math.round(input.metrics.durationSec / 60)} minutes
- Word count: ${input.metrics.wordCount}
- Speech rate: ${input.metrics.speechRate.toFixed(1)} wpm
- Filler words: ${input.metrics.fillerWordCount}
- Pauses: ${input.metrics.pauseCount}
- Confidence: ${(input.metrics.averageConfidence * 100).toFixed(0)}%

JSON fields: same as practice mode.`;
  return { system, user };
}

function validateFeedbackShape(obj: any): obj is AIFeedbackData {
  if (!obj || typeof obj !== 'object') return false;
  const keys = [
    'overallScore',
    'pacingScore',
    'toneScore',
    'clarityScore',
    'sentimentScore',
    'languageComplexity',
    'comments',
    'strengths',
    'improvements',
    'recommendations',
  ];
  for (const k of keys) if (!(k in obj)) return false;
  const inRange = (n: any, min: number, max: number) => typeof n === 'number' && n >= min && n <= max;
  const arrOk = (a: any) => Array.isArray(a) && a.length >= 3 && a.length <= 5 && a.every((s) => typeof s === 'string' && s.trim().length > 0);
  return (
    inRange(obj.overallScore, 0, 10) &&
    inRange(obj.pacingScore, 0, 10) &&
    inRange(obj.toneScore, 0, 10) &&
    inRange(obj.clarityScore, 0, 10) &&
    typeof obj.comments === 'string' && obj.comments.trim().length >= 50 &&
    typeof obj.languageComplexity === 'number' && inRange(obj.languageComplexity, 0, 10) &&
    typeof obj.sentimentScore === 'number' && obj.sentimentScore >= -1 && obj.sentimentScore <= 1 &&
    arrOk(obj.strengths) && arrOk(obj.improvements) && arrOk(obj.recommendations)
  );
}

async function withRetries<T>(fn: () => Promise<T>, attempts = 3, baseDelayMs = 500): Promise<T> {
  let lastErr: any;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        const delay = baseDelayMs * Math.pow(2, i);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastErr;
}

export async function generateStructuredFeedback(
  input: {
    mode: 'practice' | 'evaluation';
    transcriptText: string;
    metrics: { durationSec: number; wordCount: number; speechRate: number; fillerWordCount: number; pauseCount: number; averageConfidence: number };
    correlationId?: string;
  }
): Promise<{ feedback: AIFeedbackData; model: string }> {
  const logger = withCorrelationId(input.correlationId);
  const { system, user } =
    input.mode === 'evaluation' ? buildEvaluationPrompt(input) : buildPracticePrompt(input);

  // Use local mock if no credentials or flag set
  if (!process.env.AZURE_OPENAI_ENDPOINT || !process.env.AZURE_OPENAI_KEY || String(process.env.USE_LOCAL_MOCKS || '').toLowerCase() === 'true') {
    const { feedback, model } = await mockAI.generateStructuredFeedback(input);
    logger.info({ model }, 'OpenAI mock feedback generated');
    return { feedback, model };
  }

  const { content, model } = await withRetries(
    async () => chatCompletions(system, user, { responseAsJson: true, temperature: 0.7, maxTokens: 1800, correlationId: input.correlationId }),
    3,
    600
  );

  let parsed: any;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    logger.error({ err: (err as any)?.message }, 'OpenAI JSON parse failed');
    throw new Error('Invalid JSON from OpenAI');
  }

  if (!validateFeedbackShape(parsed)) {
    logger.error({}, 'OpenAI feedback schema invalid');
    throw new Error('Invalid feedback structure from OpenAI');
  }

  logger.info({ model }, 'OpenAI feedback generated');
  return { feedback: parsed as AIFeedbackData, model };
}
