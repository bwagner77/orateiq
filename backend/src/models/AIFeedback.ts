import { Feedback, IFeedback } from './Feedback';
import mongoose, { Document, Model } from 'mongoose';

export interface IAIFeedback extends IFeedback {
  modelVersion: string;
  generatedAt?: Date;
}

const AIFeedbackSchema = new mongoose.Schema<IAIFeedback>({
  modelVersion: { type: String, required: true },
  generatedAt: { type: Date }
});

// Use discriminator without generic on an any-typed callee; then cast explicitly.
// This avoids TS2347 (Untyped function calls may not accept type arguments).
export const AIFeedback = (Feedback as Model<IFeedback>).discriminator('AI', AIFeedbackSchema) as Model<IAIFeedback>;
