import { withCorrelationId } from '../utils/logger';
import { Speech } from '../models/Speech';
import { generateSasUrl } from './azureStorageService';
import { transcribe as azureTranscribe, WordInfo } from './azureSTTService';

export async function processSpeech(speechId: string, correlationId: string): Promise<void> {
  const logger = withCorrelationId(correlationId);
  const speech = await Speech.findOne({ id: speechId } as any);
  if (!speech) {
    const err = new Error('Speech not found');
    logger.error({ speechId }, 'Worker: speech not found');
    throw err;
  }

  const start = Date.now();
  logger.info({ speechId, status: (speech as any).status }, 'Pipeline: start');

  try {
    // Stage: Transcribing
    await (speech as any).markTranscribing();
    const { transcript, words } = await transcribeAudio(speech, correlationId);
    (speech as any).transcript = transcript as any;
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId, wordCount: transcript.wordCount }, 'Pipeline: transcribing complete');

    // Stage: Analyzing
    await (speech as any).markAnalyzing();
    const analysis = await calculateSpeechAnalysis(speech as any, correlationId, words);
    (speech as any).speechAnalysis = analysis as any;
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId }, 'Pipeline: analysis complete');

    // Advance to next stage for future AI feedback (not implemented in this batch)
    await (speech as any).markGeneratingFeedback();
    logger.info({ speechId, totalMs: Date.now() - start }, 'Pipeline: stages complete');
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
