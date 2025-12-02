import {
  calculateWordCount,
  calculateSpeechAnalysis,
  transcribeAudio,
  generateFeedback,
  processSpeech
} from '../../../../backend/src/services/speechProcessingService';

jest.mock('../../../../backend/src/utils/logger', () => ({
  withCorrelationId: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() })
}));

jest.mock('../../../../backend/src/services/azureStorageService', () => ({
  generateSasUrl: jest.fn().mockResolvedValue('http://local/mock.sas')
}));

jest.mock('../../../../backend/src/services/azureSTTService', () => ({
  transcribe: jest.fn().mockResolvedValue({
    text: 'um hello world you know',
    language: 'en-US',
    confidence: 0.9,
    words: [
      { offsetMs: 0, durationMs: 100, confidence: 0.9 },
      { offsetMs: 800, durationMs: 100, confidence: 0.9 },
      { offsetMs: 1600, durationMs: 100, confidence: 0.9 }
    ]
  })
}));

jest.mock('../../../../backend/src/services/azureOpenAIService', () => ({
  generateStructuredFeedback: jest.fn().mockResolvedValue({
    feedback: {
      overallScore: 8,
      pacingScore: 7,
      toneScore: 8,
      clarityScore: 7,
      sentimentScore: 0.5,
      languageComplexity: 6,
      comments: 'Good job',
      strengths: ['s1','s2','s3'],
      improvements: ['i1','i2','i3'],
      recommendations: ['r1','r2','r3']
    },
    model: 'gpt-mock'
  })
}));

jest.mock('../../../../backend/src/models/AIFeedback', () => ({
  AIFeedback: { create: jest.fn().mockResolvedValue({ toObject: () => ({ id: 'fb1' }) }) }
}));

jest.mock('../../../../backend/src/services/notificationService', () => ({
  notifyFeedbackReady: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../../../../backend/src/models/Speech', () => ({
  Speech: {
    findOne: jest.fn()
  }
}));

const { Speech } = require('../../../../backend/src/models/Speech');
const { transcribe } = require('../../../../backend/src/services/azureSTTService');
const { generateStructuredFeedback } = require('../../../../backend/src/services/azureOpenAIService');
const { AIFeedback } = require('../../../../backend/src/models/AIFeedback');
const { notifyFeedbackReady } = require('../../../../backend/src/services/notificationService');


describe('SpeechProcessingService', () => {
  const cid = 'corr-abc';
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('calculateWordCount handles whitespace and empty safely', () => {
    expect(calculateWordCount('one  two   three')).toBe(3);
    expect(calculateWordCount('  spaced\nlines\tand\twords ')).toBe(4);
    expect(calculateWordCount('')).toBe(0);
  });

  test('calculateSpeechAnalysis computes metrics and pauses', async () => {
    const speech: any = {
      id: 'sp1',
      audioMetadata: { duration: 120 },
      transcript: { text: 'um hello world you know', wordCount: 5, confidence: 0.8 }
    };
    const words = [
      { offsetMs: 0, durationMs: 100, confidence: 0.9 },
      { offsetMs: 800, durationMs: 100, confidence: 0.9 },
      { offsetMs: 2000, durationMs: 100, confidence: 0.9 }
    ];
    const res = await calculateSpeechAnalysis(speech, cid, words as any);
    expect(res.speechRate).toBeCloseTo(2.5); // 5 words / 2 min
    expect(res.fillerWordCount).toBeGreaterThanOrEqual(1); // counts 'um' and 'you know'
    expect(res.pauseCount).toBeGreaterThanOrEqual(1); // gap > 500ms
    expect(res.averageConfidence).toBeGreaterThan(0);
  });

  test('calculateSpeechAnalysis handles no words and falls back confidence', async () => {
    const speech: any = {
      id: 'sp1',
      audioMetadata: { duration: 60 },
      transcript: { text: 'hello world', wordCount: 2, confidence: NaN }
    };
    const res = await calculateSpeechAnalysis(speech, cid);
    expect(res.speechRate).toBeCloseTo(2);
    expect(res.pauseCount).toBe(0);
    // Fallback clamps to [0,1]
    expect(res.averageConfidence).toBeGreaterThanOrEqual(0);
    expect(res.averageConfidence).toBeLessThanOrEqual(1);
  });

  test('transcribeAudio throws without audioMetadata', async () => {
    await expect(transcribeAudio({} as any, cid)).rejects.toThrow('AudioMetadata not found');
  });

  test('transcribeAudio uses STT and returns transcript+words', async () => {
    const speech: any = { id: 'sp1', audioMetadata: { filePath: 'blob/name', format: 'WAV', duration: 60 }, transcript: { language: 'en-US' } };
    const out = await transcribeAudio(speech, cid);
    expect(out.transcript.wordCount).toBeGreaterThan(0);
    expect(out.words?.length).toBeGreaterThan(0);
    expect(transcribe).toHaveBeenCalled();
  });

  test('generateFeedback calls OpenAI adapter and returns structured data', async () => {
    const speech: any = {
      id: 'sp2',
      transcript: { text: 'hello world', wordCount: 2 },
      speechAnalysis: { speechRate: 120, fillerWordCount: 0, pauseCount: 0, averageConfidence: 0.9 },
      audioMetadata: { duration: 60 }
    };
    const out = await generateFeedback(speech, cid, 'practice');
    expect(out.modelVersion).toBe('gpt-mock');
    expect(generateStructuredFeedback).toHaveBeenCalled();
  });

  test('processSpeech happy path updates stages and notifies', async () => {
    const speechDoc: any = {
      id: 'sp3', userId: 'u1', status: 'uploaded',
      audioMetadata: { filePath: 'blob/name', format: 'WAV', duration: 60 },
      markTranscribing: jest.fn(),
      markAnalyzing: jest.fn(),
      markGeneratingFeedback: jest.fn(),
      markFeedbackReady: jest.fn(),
      save: jest.fn(),
      set: jest.fn()
    };
    Speech.findOne.mockResolvedValue(speechDoc);

    await processSpeech('sp3', cid);
    expect(speechDoc.markTranscribing).toHaveBeenCalled();
    expect(speechDoc.markAnalyzing).toHaveBeenCalled();
    expect(speechDoc.markGeneratingFeedback).toHaveBeenCalled();
    expect(speechDoc.markFeedbackReady).toHaveBeenCalled();
    expect(AIFeedback.create).toHaveBeenCalled();
    expect(notifyFeedbackReady).toHaveBeenCalledWith('u1', 'sp3', cid);
  });

  test('processSpeech continues when feedback generation fails', async () => {
    const speechDoc: any = {
      id: 'sp4', userId: 'u1', status: 'uploaded',
      audioMetadata: { filePath: 'blob/name', format: 'WAV', duration: 60 },
      transcript: { text: 'hi', wordCount: 1, confidence: 0.9 },
      speechAnalysis: { speechRate: 60, fillerWordCount: 0, pauseCount: 0, averageConfidence: 0.9 },
      markTranscribing: jest.fn(),
      markAnalyzing: jest.fn(),
      markGeneratingFeedback: jest.fn(),
      markFeedbackReady: jest.fn(),
      save: jest.fn(),
      set: jest.fn()
    };
    Speech.findOne.mockResolvedValue(speechDoc);

    const { generateStructuredFeedback } = require('../../../../backend/src/services/azureOpenAIService');
    generateStructuredFeedback.mockRejectedValueOnce(new Error('OpenAI down'));

    await processSpeech('sp4', cid);
    // Should still reach feedback ready despite generate feedback failure
    expect(speechDoc.markGeneratingFeedback).toHaveBeenCalled();
    expect(speechDoc.markFeedbackReady).toHaveBeenCalled();
    expect(AIFeedback.create).not.toHaveBeenCalled();
  });
});
