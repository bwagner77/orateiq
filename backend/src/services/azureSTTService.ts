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

  // Validate downloaded file exists and is non-empty
  try {
    if (!fs.existsSync(tempPath)) {
      throw new Error(`Audio file not found at ${tempPath}`);
    }
    const stats = fs.statSync(tempPath);
    if (!stats || stats.size === 0) {
      throw new Error(`Audio file is empty at ${tempPath}`);
    }
    // Audio diagnostics: basic file details
    logger.info(
      {
        correlationId: opts?.correlationId,
        filePath: tempPath,
        fileSize: stats.size,
        ext: path.extname(tempPath),
      },
      'Audio file details'
    );

    // WAV header diagnostics (if applicable)
    if (path.extname(tempPath).toLowerCase() === '.wav') {
      try {
        const headerBuffer = fs.readFileSync(tempPath).slice(0, 44);
        const channels = headerBuffer.readUInt16LE(22);
        const sampleRate = headerBuffer.readUInt32LE(24);
        const bitsPerSample = headerBuffer.readUInt16LE(34);

        logger.info(
          {
            correlationId: opts?.correlationId,
            channels,
            sampleRate,
            bitsPerSample,
          },
          'WAV file format'
        );

        if (sampleRate !== 16000 && sampleRate !== 8000) {
          logger.warn(
            { correlationId: opts?.correlationId, sampleRate },
            'Audio sample rate may not be optimal for speech recognition. Azure prefers 16kHz or 8kHz'
          );
        }
      } catch (e) {
        logger.warn({ correlationId: opts?.correlationId }, 'Could not read WAV header');
      }
    }
  } catch (e: any) {
    logger.error({ err: e?.message, tempPath }, 'STT: invalid temp audio file');
    throw e;
  }

  // Use PushAudioInputStream + recognizeOnceAsync for single-file transcription
  const audioBuffer = fs.readFileSync(tempPath);
  if (!audioBuffer || audioBuffer.length === 0) {
    throw new Error('Audio buffer is empty or undefined');
  }
  // Detect PCM WAV format and bind explicit format for accurate decoding
  let sampleRate = 16000;
  let channels = 1;
  let bitsPerSample = 16;
  const fileExt = path.extname(tempPath).toLowerCase();
  if (fileExt === '.wav') {
    try {
      const header = fs.readFileSync(tempPath).slice(0, 44);
      channels = header.readUInt16LE(22);
      sampleRate = header.readUInt32LE(24);
      bitsPerSample = header.readUInt16LE(34);
      logger.info(
        { correlationId: opts?.correlationId, sampleRate, channels, bitsPerSample },
        'Creating AudioStreamFormat with detected format'
      );
    } catch (e) {
      logger.warn({ correlationId: opts?.correlationId }, 'Could not read WAV header, using defaults');
    }
  }
  const wavFormat = fileExt === '.wav' ? sdk.AudioStreamFormat.getWaveFormatPCM(sampleRate, bitsPerSample, channels) : undefined;
  const pushStream = wavFormat ? sdk.AudioInputStream.createPushStream(wavFormat) : sdk.AudioInputStream.createPushStream();
  const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream);
  const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

  let combinedText = '';
  const words: WordInfo[] = [];
  const confidences: number[] = [];

  const toMs = (hundredNs: number) => Math.round(hundredNs / 10000);

  const result: TranscriptionResult = await new Promise((resolve, reject) => {
    // Session observability
    recognizer.sessionStarted = (_s: any, _e: any) => {
      logger.info({ correlationId: opts?.correlationId }, 'STT session started');
    };
    recognizer.sessionStopped = (_s: any, _e: any) => {
      logger.info({ correlationId: opts?.correlationId }, 'STT session stopped');
    };

    // Enhanced canceled logging for completeness (may not fire with recognizeOnceAsync)
    recognizer.canceled = (_s: any, e: any) => {
      const reason = e?.reason;
      const errorCode = e?.errorCode;
      const errorDetails = e?.errorDetails;
      const errorMessage = (e as any)?.errorMessage;
      const sessionId = e?.sessionId;
      const offset = (e as any)?.offset;
      logger.error({ reason, errorCode, errorDetails, errorMessage, sessionId, offset }, 'STT canceled with full details');
      try { recognizer.close(); } catch {}
      const details = errorDetails || errorMessage || String(reason) || 'Unknown error';
      reject(new Error(`STT canceled: ${errorCode ?? 'unknown'} - ${details}`));
    };

    logger.info({ correlationId: opts?.correlationId }, 'STT recognition starting');

    recognizer.recognizeOnceAsync(
      (res: any) => {
        try {
          logger.info({ reason: res?.reason }, 'STT recognition complete');
          if (res?.reason === sdk.ResultReason.RecognizedSpeech) {
            const text = String(res.text || '').trim();
            if (text) combinedText = text;
            try {
              const json = res.properties?.getProperty?.(sdk.PropertyId.SpeechServiceResponse_JsonResult);
              if (json) {
                const parsed = JSON.parse(json);
                const nbest = parsed.NBest?.[0];
                if (typeof nbest?.Confidence === 'number') confidences.push(nbest.Confidence);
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
            } catch { /* ignore parse */ }
            const avgConf =
              confidences.length > 0
                ? Math.max(0, Math.min(1, confidences.reduce((a, b) => a + b, 0) / confidences.length))
                : 0.8;
            try { recognizer.close(); } catch {}
            resolve({ text: combinedText, language, confidence: avgConf, words });
          } else if (res?.reason === sdk.ResultReason.NoMatch) {
            logger.warn({}, 'STT no speech recognized');
            try { recognizer.close(); } catch {}
            reject(new Error('No speech recognized'));
          } else if (res?.reason === sdk.ResultReason.Canceled) {
            const details = sdk.CancellationDetails.fromResult(res);
            logger.error({ reason: details?.reason, errorCode: details?.ErrorCode, errorDetails: details?.errorDetails }, 'STT canceled (details from result)');
            try { recognizer.close(); } catch {}
            reject(new Error(`STT canceled: ${details?.ErrorCode ?? 'unknown'} - ${details?.errorDetails || 'Unknown error'}`));
          } else {
            logger.error({ reason: res?.reason }, 'STT recognition failed');
            try { recognizer.close(); } catch {}
            reject(new Error(`Recognition failed: ${res?.reason}`));
          }
        } catch (cbErr: any) {
          try { recognizer.close(); } catch {}
          reject(cbErr);
        }
      },
      (err: any) => {
        logger.error({ err: (err && err.message) || String(err) }, 'STT recognition error');
        try { recognizer.close(); } catch {}
        reject(err);
      }
    );

    // Feed audio AFTER recognition has started to avoid race conditions
    setTimeout(() => {
      try {
        pushStream.write(audioBuffer);
        pushStream.close();
        logger.info({ correlationId: opts?.correlationId, bufferSize: audioBuffer.length }, 'Audio data written to stream');
      } catch (feedErr: any) {
        logger.error({ correlationId: opts?.correlationId, err: feedErr?.message }, 'STT audio feed failed');
        try { recognizer.close(); } catch {}
        reject(feedErr);
      }
    }, 100);
  });

  try {
    fs.unlinkSync(tempPath);
  } catch {
    // ignore cleanup error
  }

  logger.info({ textLength: result.text.length }, 'STT transcription complete');
  return result;
}
