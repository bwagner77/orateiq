import { withCorrelationId } from '../utils/logger';

export type WordInfo = {
  word: string;
  offsetMs: number;
  durationMs: number;
  confidence: number;
};

export async function transcribe(
  audioUrl: string,
  opts: { language?: string; enableWordLevelTimestamps?: boolean; correlationId?: string }
): Promise<{ text: string; language: string; confidence: number; words?: WordInfo[] }> {
  const logger = withCorrelationId(opts?.correlationId);
  const language = opts.language || 'en-US';
  // Derive a deterministic seed from the URL
  const base = decodeURIComponent(audioUrl).split('/').pop() || 'speech';
  const wordsBase = base.replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9]+/gi, ' ').trim() || 'mock speech sample';
  const tokens = wordsBase.split(/\s+/).filter(Boolean).slice(0, 6);
  const core = tokens.length ? tokens.join(' ') : 'practice session sample';
  const text = `${core} This is a locally generated mock transcript used for validation.`;

  const mockWords: WordInfo[] = [];
  let offset = 0;
  for (const w of text.split(/\s+/)) {
    const dur = 200 + Math.floor(Math.random() * 120);
    mockWords.push({ word: w.replace(/[^\w']/g, ''), offsetMs: offset, durationMs: dur, confidence: 0.9 });
    offset += dur + 120; // include gap
  }

  logger.info({ audioUrl }, 'MockSTT: returning mock transcript');
  return { text, language, confidence: 0.9, words: opts.enableWordLevelTimestamps === false ? undefined : mockWords };
}
