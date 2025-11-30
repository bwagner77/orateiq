import mongoose, { Document, Model } from 'mongoose';

export interface IFeedback extends Document {
  id: string;
  speechId: string;
  userId: string;
  type: string; // discriminator key e.g. 'AI'
  overallScore?: number;
  pacingScore?: number;
  toneScore?: number;
  clarityScore?: number;
  sentimentScore?: number; // expected range -1..1 (normalized)
  languageComplexity?: number;
  comments?: string;
  strengths?: string[];
  improvements?: string[];
  recommendations?: string[];
  error?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const arrayLimitValidator = (val: any[]) => !val || val.length <= 15; // cap lists at 15 items

const scoreValidator = (min: number, max: number) => {
  return {
    validator: (v: number | undefined) => v === undefined || (v >= min && v <= max),
    message: (props: any) => `Score ${props.value} out of range (${min}-${max})`
  };
};

const FeedbackSchema = new mongoose.Schema<IFeedback>(
  {
    id: { type: String, required: true, unique: true, index: true },
    speechId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true },
    overallScore: { type: Number, ...scoreValidator(0, 10) },
    pacingScore: { type: Number, ...scoreValidator(0, 10) },
    toneScore: { type: Number, ...scoreValidator(0, 10) },
    clarityScore: { type: Number, ...scoreValidator(0, 10) },
    sentimentScore: { type: Number, ...scoreValidator(-1, 1) },
    languageComplexity: { type: Number, ...scoreValidator(0, 10) },
    comments: { type: String },
    strengths: { type: [String], validate: { validator: arrayLimitValidator, message: 'Too many strengths' } },
    improvements: { type: [String], validate: { validator: arrayLimitValidator, message: 'Too many improvements' } },
    recommendations: { type: [String], validate: { validator: arrayLimitValidator, message: 'Too many recommendations' } },
    error: { type: String, default: null }
  },
  {
    timestamps: true,
    discriminatorKey: 'type'
  }
);

FeedbackSchema.index({ speechId: 1, type: 1 });
FeedbackSchema.index({ userId: 1, createdAt: -1 });

export const Feedback: Model<IFeedback> = mongoose.models.Feedback || mongoose.model<IFeedback>('Feedback', FeedbackSchema);
