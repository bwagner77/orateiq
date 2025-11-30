import { Schema, model } from 'mongoose';

const TranscriptSchema = new Schema({
  text: { type: String, required: true },
  wordCount: { type: Number, required: true, min: 0 },
  language: { type: String, default: 'en-US' },
  confidence: { type: Number, required: true, min: 0, max: 1 },
  generatedAt: { type: Date, default: () => new Date(), required: true }
}, { _id: false });

const SpeechAnalysisSchema = new Schema({
  speechRate: { type: Number, required: true, min: 0 },
  fillerWordCount: { type: Number, required: true, min: 0 },
  pauseCount: { type: Number, default: 0, min: 0 },
  averageConfidence: { type: Number, required: true, min: 0, max: 1 },
  generatedAt: { type: Date, default: () => new Date(), required: true }
}, { _id: false });

const AudioMetadataSchema = new Schema({
  filePath: { type: String, required: true },
  format: { type: String, enum: ['MP3', 'WAV', 'M4A', 'OGG', 'WEBM'], required: true },
  fileSize: { type: Number, required: true, min: 0, max: 104857600 },
  duration: { type: Number, required: true, min: 10, max: 1800 },
  sampleRate: { type: Number, default: null },
  uploadedAt: { type: Date, default: () => new Date(), required: true }
}, { _id: false });

const LastStageTimestampsSchema = new Schema({
  uploaded: { type: Date },
  transcribing: { type: Date },
  analyzing: { type: Date },
  generating_feedback: { type: Date },
  feedback_ready: { type: Date }
}, { _id: false });

const LastAttemptSchema = new Schema({
  timestamp: { type: Date },
  stage: { type: String },
  error: { type: String }
}, { _id: false });

const AIFeedbackSchema = new Schema({
  overallScore: { type: Number, min: 0, max: 10 },
  pacingScore: { type: Number, min: 0, max: 10 },
  toneScore: { type: Number, min: 0, max: 10 },
  clarityScore: { type: Number, min: 0, max: 10 },
  sentimentScore: { type: Number, min: -1, max: 1 },
  languageComplexity: { type: Number, min: 0, max: 10 },
  comments: { type: String },
  strengths: { type: [String], default: undefined },
  improvements: { type: [String], default: undefined },
  recommendations: { type: [String], default: undefined },
  modelVersion: { type: String },
  error: { type: String, default: null },
  generatedAt: { type: Date, default: () => new Date() }
}, { _id: false });

const SpeechSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true, minlength: 1, maxlength: 200 },
  description: { type: String, maxlength: 1000, default: null },
  recordDate: { type: Date, default: () => new Date(), required: true },
  status: { 
    type: String,
    enum: ['staging', 'uploaded', 'transcribing', 'analyzing', 'generating_feedback', 'feedback_ready', 'archived'],
    default: 'staging',
    required: true,
    index: true
  },
  audioMetadata: { type: AudioMetadataSchema, default: null },
  transcript: { type: TranscriptSchema, default: null },
  speechAnalysis: { type: SpeechAnalysisSchema, default: null },
  aiFeedback: { type: AIFeedbackSchema, default: null },
  isDeleted: { type: Boolean, default: false, required: true, index: true },
  deletedAt: { type: Date, default: null },
  retainedUntil: { type: Date, default: null, index: true },
  lastStageTimestamps: { type: LastStageTimestampsSchema, default: {} },
  lastAttempt: { type: LastAttemptSchema, default: {} },
  createdAt: { type: Date, default: () => new Date(), required: true },
  updatedAt: { type: Date, default: () => new Date(), required: true },
  completedAt: { type: Date, default: null }
});

SpeechSchema.index({ userId: 1, isDeleted: 1, createdAt: -1 });
SpeechSchema.index({ status: 1, updatedAt: 1 });

SpeechSchema.methods.markTranscribing = function () {
  this.status = 'transcribing';
  this.lastStageTimestamps = { ...(this.lastStageTimestamps || {}), transcribing: new Date() };
  this.updatedAt = new Date();
  return this.save();
};

SpeechSchema.methods.markAnalyzing = function () {
  this.status = 'analyzing';
  this.lastStageTimestamps = { ...(this.lastStageTimestamps || {}), analyzing: new Date() };
  this.updatedAt = new Date();
  return this.save();
};

SpeechSchema.methods.markGeneratingFeedback = function () {
  this.status = 'generating_feedback';
  this.lastStageTimestamps = { ...(this.lastStageTimestamps || {}), generating_feedback: new Date() };
  this.updatedAt = new Date();
  return this.save();
};

SpeechSchema.methods.markFeedbackReady = function () {
  this.status = 'feedback_ready';
  this.lastStageTimestamps = { ...(this.lastStageTimestamps || {}), feedback_ready: new Date() };
  this.updatedAt = new Date();
  return this.save();
};

export const Speech = model('Speech', SpeechSchema);
