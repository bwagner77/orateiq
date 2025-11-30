import { Schema, model } from 'mongoose';

const LastErrorSchema = new Schema({
  message: { type: String },
  stack: { type: String },
  timestamp: { type: Date }
}, { _id: false });

const ProcessingJobSchema = new Schema({
  speechId: { type: String, required: true, unique: true, index: true },
  correlationId: { type: String, required: true, index: true },
  userId: { type: String, required: true },
  status: { type: String, enum: ['pending', 'processing', 'complete', 'failed'], default: 'pending', required: true, index: true },
  attempts: { type: Number, default: 0, min: 0, max: 3 },
  currentStage: { type: String, enum: ['transcribing', 'analyzing', 'generating_feedback', null], default: null },
  lastError: { type: LastErrorSchema, default: {} },
  enqueuedAt: { type: Date, default: () => new Date(), required: true, index: true },
  startedAt: { type: Date, default: null },
  leaseExpiresAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  updatedAt: { type: Date, default: () => new Date(), required: true, index: true }
});

ProcessingJobSchema.index({ status: 1, enqueuedAt: 1 });
ProcessingJobSchema.index({ status: 1, updatedAt: 1, attempts: 1 });
ProcessingJobSchema.index({ speechId: 1 }, { unique: true });

export const ProcessingJob = model('ProcessingJob', ProcessingJobSchema);
