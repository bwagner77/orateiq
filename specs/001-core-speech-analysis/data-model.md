# Data Model – Feature 001 Core Speech Analysis

Entities, fields, relationships, validations, and state transitions derived from `spec.md` and aligned with `plan.md`.

## Entities

### Speech
- id (UUID v4, unique, indexed)
- userId (indexed)
- title (1–200 chars), description (<=1000, optional)
- recordDate (Date)
- status enum: staging | uploaded | transcribing | analyzing | generating_feedback | feedback_ready | archived
- audioMetadata (embedded): filePath, format [MP3|WAV|M4A|OGG|WEBM], fileSize<=100MB, duration 10–1800s, sampleRate?, uploadedAt
- transcript (embedded): text, wordCount, language 'en-US', confidence 0–1, generatedAt
- speechAnalysis (embedded): speechRate>0, fillerWordCount>=0, pauseCount>=0, averageConfidence 0–1, generatedAt
- isDeleted (bool, default false), deletedAt?, retainedUntil?
- lastStageTimestamps (uploaded/transcribing/analyzing/generating_feedback/feedback_ready)
- lastAttempt (timestamp, stage, error)
- createdAt, updatedAt
Indexes: `(userId, isDeleted, createdAt desc)`, `(status, updatedAt)`
Methods: markTranscribing/Analyzing/GeneratingFeedback/FeedbackReady

### ProcessingJob
- speechId (unique)
- correlationId
- userId
- status: pending | processing | complete | failed
- attempts: 0–3
- currentStage: transcribing | analyzing | generating_feedback | null
- lastError: { message, stack, timestamp }
- enqueuedAt, startedAt?, completedAt?, updatedAt
Indexes: `{ status, enqueuedAt }`, `{ status, updatedAt, attempts }`

### Feedback (base)
- id (UUID v4)
- speechId
- feedbackType: 'AI' | 'Evaluator' (discriminator key)
- overallScore (0–10), pacingScore (0–10), oneScore (0–10), clarityScore (0–10)
- sentimentScore (-1..1)
- languageComplexity (0–10)
- comments (>=50 chars)
- strengths (3–5), improvements (3–5), recommendations (3–5)
- createdAt, updatedAt
Indexes: `(speechId, feedbackType)`, `(createdAt desc)`

### AIFeedback (discriminator)
- modelVersion (string, required)

### EvaluatorFeedback (discriminator)
- evaluatorId (string, required)
- confidenceScore (0–10)
- engagementScore (0–10)

### User
- userId (unique)
- name, email (unique)
- roles: ['Speaker'|'Evaluator'|'Admin']
- createdAt, lastLoginAt?
- passwordHash (required)
- dataRetentionDays (default 30, range 7–90)
- recordingMaxMinutes (default 15, range 7–30)
- emailNotificationsEnabled (default true)

## Relationships
- User (1) owns many Speech
- Speech has-one embedded AudioMetadata/Transcript/SpeechAnalysis
- Speech has-many Feedback (AIFeedback | EvaluatorFeedback)

## Validation Rules
- Audio: format allowed set; size<=100MB; duration in [10, 1800]
- Transcript: wordCount derived via method; confidence [0,1]
- Feedback lists: 3–5 items each; comments length >= 50
- Soft delete: retainedUntil = deletedAt + dataRetentionDays

## State Transitions
staging → uploaded → transcribing → analyzing → generating_feedback → feedback_ready → archived

## Notes
- Embedded subdocuments chosen for MVP simplicity and lifecycle cohesion.
- Feedback separated for extensibility and versioning; discriminator distinguishes sources.
- ProcessingJob provides durability and recovery for async pipeline.
