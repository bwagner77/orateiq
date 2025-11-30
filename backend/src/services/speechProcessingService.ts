import { withCorrelationId } from '../utils/logger';
import { Speech } from '../models/Speech';
import { generateSasUrl } from './azureStorageService';
import { transcribe as azureTranscribe, WordInfo } from './azureSTTService';
import { generateStructuredFeedback } from './azureOpenAIService';
import { AIFeedback } from '../models/AIFeedback';
import { v4 as uuid } from 'uuid';
import { notifyFeedbackReady } from './notificationService';

export async function processSpeech(speechId: string, correlationId: string): Promise<void> {
  const logger = withCorrelationId(correlationId);
  const speech = await Speech.findOne({ id: speechId } as any);
  if (!speech) {
    const err = new Error('Speech not found');
    logger.error({ speechId }, 'Worker: speech not found');
    throw err;
  }

  const start = Date.now();
  const timings: { transcribingStart?: number; analyzingStart?: number; feedbackStart?: number } = {};
  logger.info({ speechId, status: (speech as any).status }, 'Pipeline: start');

  try {
    // Stage: Transcribing
    timings.transcribingStart = Date.now();
    await (speech as any).markTranscribing();
    const { transcript, words } = await transcribeAudio(speech, correlationId);
    (speech as any).transcript = transcript as any;
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId, wordCount: transcript.wordCount }, 'Pipeline: transcribing complete');

    // Stage: Analyzing
    timings.analyzingStart = Date.now();
    await (speech as any).markAnalyzing();
    const analysis = await calculateSpeechAnalysis(speech as any, correlationId, words);
    (speech as any).speechAnalysis = analysis as any;
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId }, 'Pipeline: analysis complete');

    // Feedback generation stage
    timings.feedbackStart = Date.now();
    await (speech as any).markGeneratingFeedback();
    try {
      const fb = await generateFeedback(speech as any, correlationId, 'practice');
      // Persist via AIFeedback discriminator
      const feedbackDoc = await AIFeedback.create({
        id: uuid(),
        speechId: speech.id,
        userId: speech.userId,
        type: 'AI',
        overallScore: fb.overallScore,
        pacingScore: fb.pacingScore,
        toneScore: fb.toneScore,
        clarityScore: fb.clarityScore,
        sentimentScore: fb.sentimentScore,
        languageComplexity: fb.languageComplexity,
        comments: fb.comments,
        strengths: fb.strengths,
        improvements: fb.improvements,
        recommendations: fb.recommendations,
        modelVersion: fb.modelVersion,
        generatedAt: fb.generatedAt
      } as any);
      (speech as any).aiFeedback = feedbackDoc.toObject();
    } catch (err: any) {
      (speech as any).aiFeedback = { error: err?.message || 'Feedback generation failed', generatedAt: new Date() } as any;
      logger.error({ speechId, err: err?.message }, 'Feedback generation failed; continuing without blocking');
    }

    // Mark as feedback ready regardless of feedback success
    await (speech as any).markFeedbackReady();
    (speech as any).completedAt = new Date();
    (speech as any).updatedAt = new Date();
    await speech.save();
    const totalMs = Date.now() - start;
    const transcribingMs = timings.analyzingStart! - timings.transcribingStart!;
    const analyzingMs = timings.feedbackStart! - timings.analyzingStart!;
    const feedbackMs = Date.now() - timings.feedbackStart!;
    logger.info({ speechId, transcribingMs, analyzingMs, feedbackMs, totalMs }, 'Pipeline: timing');

    // Notify after feedback ready
    try {
      await notifyFeedbackReady((speech as any).userId, (speech as any).id, correlationId);
    } catch (notifyErr: any) {
      logger.warn({ speechId, err: notifyErr?.message }, 'Notification failed (non-blocking)');
    }
    logger.info({ speechId, totalMs }, 'Pipeline: complete');
  } catch (error: any) {
    (speech as any).lastAttempt = {
      timestamp: new Date(),
      stage: (speech as any).status,
      error: error?.message || 'Processing error',
    };
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.error({ speechId, stage: (speech as any).status, err: error?.message }, 'Pipeline failed');
    throw error;
  }
}

export async function transcribeAudio(
  speech: any,
  correlationId: string
): Promise<{ transcript: { text: string; wordCount: number; language: string; confidence: number; generatedAt: Date }; words?: WordInfo[] }> {
  const logger = withCorrelationId(correlationId);
  if (!speech?.audioMetadata?.filePath) {
    throw new Error('AudioMetadata not found');
  }

  const audioBlobName = speech.audioMetadata.filePath as string;
  const sasUrl = await generateSasUrl(audioBlobName, 600, correlationId);
  logger.info({ speechId: speech.id, format: speech.audioMetadata.format, duration: speech.audioMetadata.duration }, 'Transcription: start');

  const stt = await azureTranscribe(sasUrl, {
    language: speech.transcript?.language || 'en-US',
    enableWordLevelTimestamps: true,
    correlationId,
  });

  const transcript = {
    text: stt.text,
    wordCount: calculateWordCount(stt.text),
    language: stt.language,
    confidence: stt.confidence,
    generatedAt: new Date(),
  };

  logger.info(
    { speechId: speech.id, wordCount: transcript.wordCount, confidence: Number(transcript.confidence.toFixed?.(3) ?? transcript.confidence) },
    'Transcription: complete'
  );
  return { transcript, words: stt.words };
}

export function calculateWordCount(text: string): number {
  if (!text) return 0;
  return text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0).length;
}

export async function calculateSpeechAnalysis(
  speech: any,
  correlationId: string,
  words?: WordInfo[]
): Promise<{ speechRate: number; fillerWordCount: number; pauseCount: number; averageConfidence: number; generatedAt: Date }> {
  const logger = withCorrelationId(correlationId);
  if (!speech?.audioMetadata) throw new Error('AudioMetadata not found');
  if (!speech?.transcript) throw new Error('Transcript not found');

  const durationSec = Number(speech.audioMetadata.duration || 0);
  const wordCount = Number(speech.transcript.wordCount || 0);
  const speechRate = durationSec > 0 ? wordCount / (durationSec / 60) : 0;

  const fillerWords = ['um', 'uh', 'like', 'you know', 'so', 'actually', 'basically', 'literally'];
  const pattern = new RegExp(`\\b(${fillerWords.map((w) => w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')).join('|')})\\b`, 'gi');
  const matches = (speech.transcript.text || '').match(pattern);
  const fillerWordCount = matches ? matches.length : 0;

  let pauseCount = 0;
  if (words && words.length > 1) {
    for (let i = 1; i < words.length; i++) {
      const prev = words[i - 1];
      const curr = words[i];
      const prevEnd = prev.offsetMs + prev.durationMs;
      const gap = curr.offsetMs - prevEnd;
      if (gap > 500) pauseCount++;
    }
  }

  let averageConfidence = Number(speech.transcript.confidence || 0);
  if ((!averageConfidence || Number.isNaN(averageConfidence)) && words && words.length) {
    const sum = words.reduce((acc, w) => acc + (Number.isFinite(w.confidence) ? w.confidence : 0), 0);
    averageConfidence = sum / words.length;
  }

  const analysis = {
    speechRate,
    fillerWordCount,
    pauseCount,
    averageConfidence: Math.max(0, Math.min(1, averageConfidence || 0)),
    generatedAt: new Date(),
  };
  logger.info(
    {
      speechId: speech.id,
      speechRate: Number(speechRate.toFixed ? speechRate.toFixed(1) : speechRate),
      fillerWordCount,
      pauseCount,
      averageConfidence: Number(analysis.averageConfidence.toFixed ? analysis.averageConfidence.toFixed(3) : analysis.averageConfidence),
    },
    'Analysis: complete'
  );
  return analysis;
}

export async function generateFeedback(
  speech: any,
  correlationId: string,
  mode: 'practice' | 'evaluation' = 'practice'
): Promise<{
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
  modelVersion: string;
  generatedAt: Date;
}> {
  const logger = withCorrelationId(correlationId);
  if (!speech?.transcript || !speech?.speechAnalysis || !speech?.audioMetadata) {
    throw new Error('Missing prerequisites for feedback');
  }
  const metrics = {
    durationSec: Number(speech.audioMetadata.duration || 0),
    wordCount: Number(speech.transcript.wordCount || 0),
    speechRate: Number(speech.speechAnalysis.speechRate || 0),
    fillerWordCount: Number(speech.speechAnalysis.fillerWordCount || 0),
    pauseCount: Number(speech.speechAnalysis.pauseCount || 0),
    averageConfidence: Number(speech.speechAnalysis.averageConfidence || 0),
  };
  logger.info({ speechId: speech.id, mode }, 'Feedback: generating');
  const { feedback, model } = await generateStructuredFeedback({
    mode,
    transcriptText: String(speech.transcript.text || ''),
    metrics,
    correlationId,
  });
  const out = { ...feedback, modelVersion: model, generatedAt: new Date() };
  logger.info({ speechId: speech.id, modelVersion: model }, 'Feedback: complete');
  return out;
}
