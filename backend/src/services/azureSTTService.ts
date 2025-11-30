import fs from 'fs';
import os from 'os';
import path from 'path';
import https from 'https';
import http from 'http';
import * as mockSTT from './mockSTTService';
import { withCorrelationId } from '../utils/logger';

export type WordInfo = {
  word: string;
  offsetMs: number;
  durationMs: number;
  confidence: number;
};

export type TranscriptionResult = {
  text: string;
  language: string;
  confidence: number;
  words?: WordInfo[];
};

function downloadToTempFile(url: string, correlationId?: string): Promise<string> {
  const logger = withCorrelationId(correlationId);
  return new Promise((resolve, reject) => {
    try {
      const client = url.startsWith('https') ? https : http;
      const ext = path.extname(new URL(url).pathname) || '.bin';
      const tmpPath = path.join(os.tmpdir(), `orateiq-audio-${Date.now()}${ext}`);
      const file = fs.createWriteStream(tmpPath);
      client
        .get(url, (res) => {
          if (res.statusCode && res.statusCode >= 400) {
            file.close();
            fs.unlink(tmpPath, () => undefined);
            return reject(new Error(`Download failed with status ${res.statusCode}`));
          }
          res.pipe(file);
          file.on('finish', () => file.close(() => resolve(tmpPath)));
        })
        .on('error', (err) => {
          file.close();
          fs.unlink(tmpPath, () => undefined);
          logger.error({ err: err?.message }, 'Audio download error');
          reject(err);
        });
    } catch (err: any) {
      reject(err);
    }
  });
}

export async function transcribe(
  audioUrl: string,
  opts: { language?: string; enableWordLevelTimestamps?: boolean; correlationId?: string }
): Promise<TranscriptionResult> {
  const logger = withCorrelationId(opts?.correlationId);
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region || String(process.env.USE_LOCAL_MOCKS || '').toLowerCase() === 'true') {
    logger.warn({}, 'STT: using LOCAL mock');
    return mockSTT.transcribe(audioUrl, opts as any);
  }

  const language = opts.language || 'en-US';
  const enableWords = opts.enableWordLevelTimestamps !== false;

  const tempPath = await downloadToTempFile(audioUrl, opts?.correlationId);
  logger.info({ tempPath }, 'Downloaded audio for STT');

  const sdk: any = require('microsoft-cognitiveservices-speech-sdk');
  const speechConfig = sdk.SpeechConfig.fromSubscription(key, region);
  speechConfig.speechRecognitionLanguage = language;
  speechConfig.outputFormat = sdk.OutputFormat.Detailed;
  if (enableWords) {
    speechConfig.setProperty(
      sdk.PropertyId.SpeechServiceResponse_RequestWordLevelTimestamps,
      'true'
    );
  }

  // Use WAV file input for compatibility; for non-wav this path won't be used in mock mode.
  const audioConfig = sdk.AudioConfig.fromWavFileInput(tempPath);
  const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

  let combinedText = '';
  const words: WordInfo[] = [];
  const confidences: number[] = [];

  const toMs = (hundredNs: number) => Math.round(hundredNs / 10000);

  const result: TranscriptionResult = await new Promise((resolve, reject) => {
    recognizer.recognized = (_s: any, e: any) => {
      if (e.result && e.result.text) {
        const text = e.result.text.trim();
        if (text) {
          combinedText += (combinedText ? ' ' : '') + text;
        }
      }
      try {
        const json = e.result.properties.getProperty(
          sdk.PropertyId.SpeechServiceResponse_JsonResult
        );
        if (json) {
          const parsed = JSON.parse(json);
          const nbest = parsed.NBest?.[0];
          if (typeof nbest?.Confidence === 'number') {
            confidences.push(nbest.Confidence);
          }
          if (enableWords && Array.isArray(nbest?.Words)) {
            for (const w of nbest.Words) {
              words.push({
                word: String(w.Word || ''),
                offsetMs: toMs(Number(w.Offset || 0)),
                durationMs: toMs(Number(w.Duration || 0)),
                confidence: Number(w.Confidence ?? 0),
              });
            }
          }
        }
      } catch {
        // ignore JSON parse
      }
    };

    recognizer.canceled = (_s: any, e: any) => {
      const reason = e.errorDetails || 'canceled';
      logger.error({ reason }, 'STT canceled');
      recognizer.close();
      reject(new Error(reason));
    };

    recognizer.sessionStopped = () => {
      try {
        recognizer.stopContinuousRecognitionAsync(() => {
          recognizer.close();
          const avgConf =
            confidences.length > 0
              ? Math.max(0, Math.min(1, confidences.reduce((a, b) => a + b, 0) / confidences.length))
              : 0.8; // default reasonable confidence
          resolve({ text: combinedText, language, confidence: avgConf, words });
        });
      } catch (err) {
        recognizer.close();
        reject(err);
      }
    };

    recognizer.sessionStarted = () => {
      logger.info({}, 'STT session started');
    };

    recognizer.startContinuousRecognitionAsync(
      () => logger.info({}, 'STT recognition started'),
      (err: any) => {
        logger.error({ err: (err && err.message) || String(err) }, 'STT start failed');
        recognizer.close();
        reject(err);
      }
    );
  });

  try {
    fs.unlinkSync(tempPath);
  } catch {
    // ignore cleanup error
  }

  logger.info({ textLength: result.text.length }, 'STT transcription complete');
  return result;
}
