# Implementation Plan: Feature 001 — Core Speech Analysis

Branch: `001-core-speech-analysis` | Spec: `specs/001-core-speech-analysis/spec.md`

Summary
- Fire-and-forget upload with async 3-stage pipeline: Transcription → Analysis → AI Feedback.
- Persistent MongoDB queue (`ProcessingJob`), worker claims FIFO, retry/backoff up to 3 attempts.
- Status flow: `uploaded` → `transcribing` → `analyzing` → `generating_feedback` → `feedback_ready`.
- Security: short-lived SAS URLs; ownership checks; soft deletion with retention.
- Observability: structured logs with `correlationId` throughout.

Technical Context
- Language/Version: Node.js 20 (TS 5), React 18 (Vite 5), Tailwind 3.
- Dependencies: Express 4, Mongoose 8, @azure/storage-blob v12, Azure STT, Azure OpenAI, jsonwebtoken v9, pino.
- Storage: MongoDB 7; Azure Blob Storage for audio.
- Testing: Backend Jest 29 + Supertest; Frontend Vitest + RTL.
- Performance Goals: ~31s metrics; ~70s feedback; polling 10s.
- Constraints: 100MB file, 10–1800s duration, attempts ≤3.

CI Quality Gates
- Workflows: `.github/workflows/tests.yml` MUST run on `push` and `pull_request`.
- Gates: `format:check` (Prettier), `lint` (ESLint), `test:coverage` ≥ 80% for backend critical modules and frontend.
- Jobs: Separate backend and frontend jobs with caching; failures block merge per Constitution Sections I–II.

Constitution Check
- Testing Standards: Unit + integration tests listed in Appendix E.
- RBAC & Privacy: Ownership enforcement; soft delete + retention; SAS TTL ≤ 3600.
- AI & Processing: Adapters for Azure STT/OpenAI; retries with backoff; recovery cron.
- Deployment: Docker + Compose; envs in Appendix F.
- Workflow Guidance: Phase 0/1 artifacts generated; tasks in Phase 2.

Project Structure
- Documentation: `specs/001-core-speech-analysis/` with plan, research, data-model, quickstart, contracts.
- Source (planned): `backend/src/models|services|api`, `frontend/src/components|pages|services`.
 
Required Backend File Structure
- backend/Dockerfile
- backend/package.json
- backend/tsconfig.json
- backend/.env.example
- backend/.eslintrc.json
- backend/.prettierrc
- backend/jest.config.js
- backend/src/app.ts
- backend/src/routes/health.ts
- backend/src/server.ts
- backend/src/config/db.ts
- backend/src/config/azure.ts
- backend/src/config/env.ts
- backend/src/models/Speech.ts
- backend/src/models/ProcessingJob.ts
- backend/src/models/AudioMetadata.ts
- backend/src/models/Transcript.ts
- backend/src/models/SpeechAnalysis.ts
- backend/src/models/Feedback.ts
- backend/src/models/AIFeedback.ts
- backend/src/models/EvaluatorFeedback.ts
- backend/src/models/User.ts
- backend/src/routes/speeches.ts
- backend/src/routes/feedback.ts
- backend/src/routes/index.ts
- backend/src/middleware/authenticate.ts
- backend/src/middleware/authorize.ts
- backend/src/middleware/correlationId.ts
- backend/src/middleware/errorHandler.ts
- backend/src/middleware/validateRequest.ts
- backend/src/services/queueService.ts
- backend/src/services/speechProcessingService.ts
- backend/src/services/azureStorageService.ts
- backend/src/services/azureSTTService.ts
- backend/src/services/azureOpenAIService.ts
- backend/src/services/notificationService.ts
- backend/src/workers/processingWorker.ts
- backend/src/jobs/recoveryJob.ts
- backend/src/utils/logger.ts
- backend/src/utils/validators.ts
- backend/src/types/express.d.ts
- backend/src/types/models.ts
- backend/tests/unit/services/
- backend/tests/unit/models/
- backend/tests/unit/utils/
- backend/tests/integration/api/
- backend/tests/integration/api/health.test.ts
- backend/tests/integration/workers/
- backend/tests/fixtures/testData.ts

Required Frontend File Structure
- frontend/Dockerfile
- frontend/index.html
- frontend/vite.config.ts
- frontend/vitest.config.ts
- frontend/tailwind.config.js
- frontend/postcss.config.js
- frontend/tsconfig.json
- frontend/package.json
- frontend/.eslintrc.json
- frontend/.prettierrc
- frontend/public/images/fallback.jpg
- frontend/src/main.tsx
- frontend/src/App.tsx
- frontend/src/api/speeches.ts
- frontend/src/api/feedback.ts
- frontend/src/api/client.ts
- frontend/src/pages/Dashboard.tsx
- frontend/src/pages/RecordingDetail.tsx
- frontend/src/pages/NotFound.tsx
- frontend/src/components/NavBar.tsx
- frontend/src/components/RecordingModal.tsx
- frontend/src/components/UploadModal.tsx
- frontend/src/components/RecordingCard.tsx
- frontend/src/components/StatusBadge.tsx
- frontend/src/components/AudioPlayer.tsx
- frontend/src/components/FeedbackPanel.tsx
- frontend/src/components/MetricsGrid.tsx
- frontend/src/components/TranscriptView.tsx
- frontend/src/components/Loading.tsx
- frontend/src/components/ErrorMessage.tsx
- frontend/src/components/EmptyState.tsx
- frontend/src/hooks/usePolling.ts
- frontend/src/hooks/useRecorder.ts
- frontend/src/hooks/useAudioUpload.ts
- frontend/src/contexts/NotificationContext.tsx
- frontend/src/types/speech.ts
- frontend/src/types/feedback.ts
- frontend/src/types/api.ts
- frontend/src/utils/formatDuration.ts
- frontend/src/utils/formatDate.ts
- frontend/src/utils/logger.ts
- frontend/src/__tests__/pages/
- frontend/src/__tests__/components/
- frontend/src/__tests__/hooks/
- frontend/test/setup.ts

Docker and DevOps Configuration
- docker-compose.yml services: mongodb, backend-api, backend-worker, frontend.
- Backend Dockerfile: dev/prod multi-stage (Node 20 alpine).
- Frontend Dockerfile: dev stage and prod build to nginx.
- ESLint + Prettier configs included.

Health & Readiness Checks
- `/health`: returns 200 `{ status: "ok", time }`.
- `/ready`: returns 200 when DB ping succeeds and required env vars present; returns 503 otherwise.
- Strict mode (`READINESS_CHECK_STRICT=true`): also validate adapter configs (storage, transcription) and include detailed `checks` in payload.
- Both endpoints log with `correlationId`.

---

## Appendix A: Complete Data Model Schemas

### Speech Model (speeches collection)

```typescript
{
  id: { 
    type: String, 
    required: true, 
    unique: true, 
    index: true 
  },
  userId: { 
    type: String, 
    required: true, 
    index: true 
  },
  title: { 
    type: String, 
    required: true, 
    minLength: 1,
    maxLength: 200 
  },
  description: { 
    type: String, 
    maxLength: 1000,
    default: null
  },
  recordDate: { 
    type: Date, 
    default: () => new Date(),
    required: true
  },
  status: { 
    type: String,
    enum: ['staging', 'uploaded', 'transcribing', 'analyzing', 'generating_feedback', 'feedback_ready', 'archived'],
    default: 'staging',
    required: true,
    index: true
  },
  audioMetadata: {
    type: {
      filePath: { type: String, required: true },
      format: { type: String, enum: ['MP3', 'WAV', 'M4A', 'OGG', 'WEBM'], required: true },
      fileSize: { type: Number, required: true, min: 0, max: 104857600 },
      duration: { type: Number, required: true, min: 10, max: 1800 },
      sampleRate: { type: Number, default: null },
      uploadedAt: { type: Date, default: () => new Date(), required: true }
    },
    default: null
  },
  transcript: {
    type: {
      text: { type: String, required: true },
      wordCount: { type: Number, required: true, min: 0 },
      language: { type: String, default: 'en-US' },
      confidence: { type: Number, required: true, min: 0, max: 1 },
      generatedAt: { type: Date, default: () => new Date(), required: true }
    },
    default: null
  },
  speechAnalysis: {
    type: {
      speechRate: { type: Number, required: true, min: 0 },
      fillerWordCount: { type: Number, required: true, min: 0 },
      pauseCount: { type: Number, default: 0, min: 0 },
      averageConfidence: { type: Number, required: true, min: 0, max: 1 },
      generatedAt: { type: Date, default: () => new Date(), required: true }
    },
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false,
    required: true,
    index: true
  },
  deletedAt: {
    type: Date,
    default: null
  },
  retainedUntil: {
    type: Date,
    default: null,
    index: true
  },
  lastStageTimestamps: {
    type: {
      uploaded: { type: Date },
      transcribing: { type: Date },
      analyzing: { type: Date },
      generating_feedback: { type: Date },
      feedback_ready: { type: Date }
    },
    default: {}
  },
  lastAttempt: {
    type: {
      timestamp: { type: Date },
      stage: { type: String },
      error: { type: String }
    },
    default: {}
  },
  createdAt: {
    type: Date,
    default: () => new Date(),
    required: true
  },
  updatedAt: {
    type: Date,
    default: () => new Date(),
    required: true
  }
}

// Compound Indexes
Index 1: { userId: 1, isDeleted: 1, createdAt: -1 }
Index 2: { status: 1, updatedAt: 1 }

// Instance Methods
markTranscribing(): Set status='transcribing', set lastStageTimestamps.transcribing=now, set updatedAt=now, save
markAnalyzing(): Set status='analyzing', set lastStageTimestamps.analyzing=now, set updatedAt=now, save
markGeneratingFeedback(): Set status='generating_feedback', set lastStageTimestamps.generating_feedback=now, set updatedAt=now, save
markFeedbackReady(): Set status='feedback_ready', set lastStageTimestamps.feedback_ready=now, set updatedAt=now, save
```

### ProcessingJob Model (processing_jobs collection)

```typescript
{
  speechId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  correlationId: {
    type: String,
    required: true,
    index: true
  },
  userId: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'complete', 'failed'],
    default: 'pending',
    required: true,
    index: true
  },
  attempts: {
    type: Number,
    default: 0,
    min: 0,
    max: 3
  },
  currentStage: {
    type: String,
    enum: ['transcribing', 'analyzing', 'generating_feedback', null],
    default: null
  },
  lastError: {
    type: {
      message: { type: String },
      stack: { type: String },
      timestamp: { type: Date }
    },
    default: {}
  },
  enqueuedAt: {
    type: Date,
    default: () => new Date(),
    required: true,
    index: true
  },
  startedAt: {
    type: Date,
    default: null
  },
  completedAt: {
    type: Date,
    default: null
  },
  updatedAt: {
    type: Date,
    default: () => new Date(),
    required: true,
    index: true
  }
}

// Compound Indexes
Index 1: { status: 1, enqueuedAt: 1 }
Index 2: { status: 1, updatedAt: 1, attempts: 1 }
Index 3: { speechId: 1 } (unique)
```

### Feedback Base Model (feedback collection)

```typescript
{
  id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  speechId: {
    type: String,
    required: true,
    index: true
  },
  feedbackType: {
    type: String,
    enum: ['AI', 'Evaluator'],
    required: true
  },
  overallScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  pacingScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  toneScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  clarityScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  sentimentScore: {
    type: Number,
    required: true,
    min: -1,
    max: 1
  },
  languageComplexity: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  comments: {
    type: String,
    required: true,
    minLength: 50
  },
  strengths: {
    type: [String],
    required: true,
    validate: arr => arr.length >= 3 && arr.length <= 5
  },
  improvements: {
    type: [String],
    required: true,
    validate: arr => arr.length >= 3 && arr.length <= 5
  },
  recommendations: {
    type: [String],
    required: true,
    validate: arr => arr. length >= 3 && arr. length <= 5
  },
  createdAt: {
    type: Date,
    default: () => new Date(),
    required: true
  },
  updatedAt: {
    type: Date,
    default: () => new Date(),
    required: true
  }
}

// Discriminator Key: feedbackType
// Compound Indexes
Index 1: { speechId: 1, feedbackType: 1 }
Index 2: { createdAt: -1 }
```

### AIFeedback Model (discriminator on Feedback)

```typescript
// Extends Feedback with discriminator value 'AI'
{
  // All base Feedback fields inherited
  modelVersion: {
    type: String,
    required: true
  }
}
```

### EvaluatorFeedback Model (discriminator on Feedback)

```typescript
// Extends Feedback with discriminator value 'Evaluator'
{
  // All base Feedback fields inherited
  evaluatorId: {
    type: String,
    required: true
  },
  confidenceScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  },
  engagementScore: {
    type: Number,
    required: true,
    min: 0,
    max: 10
  }
}
```

### User Model (users collection - additions)

```typescript
{
  // Existing fields
  userId: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  roles: { type: [String], enum: ['Speaker', 'Evaluator', 'Admin'], required: true },
  createdAt: { type: Date, default: () => new Date() },
  lastLoginAt: { type: Date, default: null },
  
  // NEW FIELDS
  passwordHash: {
    type: String,
    required: true
  },
  dataRetentionDays: {
    type: Number,
    default: 30,
    min: 7,
    max: 90,
    required: true
  },
  recordingMaxMinutes: {
    type: Number,
    default: 15,
    min: 7,
    max: 30,
    required: true
  },
  emailNotificationsEnabled: {
    type: Boolean,
    default: true,
    required: true
  }
}
```

---

## Appendix B: Service Layer Pseudocode

### QueueService Methods

**enqueue(speechId, userId, correlationId)**
```
1. Find existing = ProcessingJob.findOne({ speechId, status: { $in: ['pending', 'processing'] } })
2. If existing exists:
  - Log warning "Job already exists" with { speechId, correlationId, existingJobId: existing._id }
  - Return existing
3. Create job = ProcessingJob.create({ speechId, userId, correlationId, status: 'pending', attempts: 0, enqueuedAt: new Date(), updatedAt: new Date() })
4. Log info "Job enqueued" with { jobId: job._id, speechId, userId, correlationId }
5.  Return job
```

**claimNextJob()**
```
1. job = ProcessingJob.findOneAndUpdate(
    { status: 'pending', attempts: { $lt: 3 } },
    { $set: { status: 'processing', startedAt: new Date(), updatedAt: new Date() }, $inc: { attempts: 1 } },
    { sort: { enqueuedAt: 1 }, new: true }
  )
2. If job exists:
  - waitTime = Date.now() - job.enqueuedAt. getTime()
  - Log info "Worker claimed job" with { jobId: job._id, speechId: job.speechId, attempt: job.attempts, correlationId: job.correlationId, waitTime }
3. Return job or null
```

**completeJob(jobId, correlationId)**
```
1.  ProcessingJob.findByIdAndUpdate(jobId, { status: 'complete', completedAt: new Date(), updatedAt: new Date() })
2. Log info "Job completed" with { jobId, correlationId }
```

**failJob(jobId, error, correlationId)**
```
1. job = ProcessingJob.findById(jobId)
2. If job is null: throw Error("Job not found")
3.  If job.attempts >= 3:
  - job.status = 'failed'
  - job.lastError = { message: error.message, stack: error.stack, timestamp: new Date() }
  - Log error "Job permanently failed" with { jobId, correlationId, attempts: job.attempts, errorMessage: error.message }
4. Else:
  - job.status = 'pending'
  - job.lastError = { message: error.message, timestamp: new Date() }
  - Log warn "Job retry scheduled" with { jobId, correlationId, attempt: job.attempts, errorMessage: error.message }
5. job.updatedAt = new Date()
6. job.save()
```

**findStuckJobs(staleThresholdMinutes = 15)**
```
1. staleTime = new Date(Date.now() - staleThresholdMinutes * 60 * 1000)
2.  jobs = ProcessingJob.find({ status: 'processing', updatedAt: { $lt: staleTime }, attempts: { $lt: 3 } })
3. Return jobs
```

**resetJob(jobId, correlationId)**
```
1. ProcessingJob.findByIdAndUpdate(jobId, { status: 'pending', startedAt: null, updatedAt: new Date() })
2.  Log info "Job reset to pending" with { jobId, correlationId }
```

---

### SpeechProcessingService Methods

**processSpeech(speechId, correlationId)**
```
1.  speech = Speech.findOne({ id: speechId })
2. If speech is null: throw Error("Speech not found")
3. Log info "Starting pipeline" with { speechId, correlationId, currentStatus: speech.status }
4.  Try:
  a. speech.markTranscribing() and await
  b. transcript = this.transcribeAudio(speech, correlationId) and await
  c. speech. transcript = transcript
  d. speech.save() and await
   
  e. speech.markAnalyzing() and await
  f. speechAnalysis = this.calculateSpeechAnalysis(speech, correlationId) and await
  g. speech.speechAnalysis = speechAnalysis
  h. speech.save() and await
   
  i. speech.markGeneratingFeedback() and await
  j. aiFeedback = this.generateAIFeedback(speech, correlationId) and await
   
  k. speech.markFeedbackReady() and await
  l. notificationService.notifyFeedbackReady(speech. userId, speechId) and await
   
  m.  totalDuration = Date.now() - speech.lastStageTimestamps.uploaded. getTime()
  n. Log info "Pipeline complete" with { speechId, correlationId, totalDuration }
5. Catch error:
  a. speech.lastAttempt = { timestamp: new Date(), stage: speech.status, error: error.message }
  b. speech.save()
  c. Log error "Pipeline stage failed" with { speechId, correlationId, stage: speech.status, errorMessage: error.message, errorStack: error.stack }
  d. Re-throw error
```

**transcribeAudio(speech, correlationId)**
```
1. If speech. audioMetadata is null: throw Error("AudioMetadata not found")
2.  audioMetadata = speech.audioMetadata
3. audioUrl = azureStorageService.generateSasUrl(audioMetadata. filePath, correlationId) and await
4. Log info "Starting transcription" with { speechId: speech.id, correlationId, audioFormat: audioMetadata.format, duration: audioMetadata.duration }
5. transcriptionResult = azureSTTService.transcribe(audioUrl, { language: 'en-US', enableWordLevelTimestamps: true, correlationId }) and await
6.  transcript = {
    text: transcriptionResult.text,
    wordCount: this.calculateWordCount(transcriptionResult.text),
    language: transcriptionResult.language,
    confidence: transcriptionResult.confidence,
    generatedAt: new Date()
  }
7. Log info "Transcription complete" with { speechId: speech.id, correlationId, wordCount: transcript.wordCount, confidence: transcript.confidence. toFixed(2) }
8. Return transcript
```

**calculateWordCount(text)**
```
1. words = text.split(/\s+/)
2. filteredWords = words.filter(word => word.length > 0)
3. Return filteredWords.length
```

**calculateSpeechAnalysis(speech, correlationId)**
```
1. If speech.audioMetadata is null: throw Error("AudioMetadata not found")
2. If speech.transcript is null: throw Error("Transcript not found")
3. audioMetadata = speech.audioMetadata
4. transcript = speech.transcript
5. Log info "Calculating speech analysis" with { speechId: speech.id, correlationId }
6. speechRate = (transcript.wordCount / (audioMetadata.duration / 60))
7. fillerWords = ['um', 'uh', 'like', 'you know', 'so', 'actually', 'basically', 'literally']
8. pattern = new RegExp('\\b(' + fillerWords.join('|') + ')\\b', 'gi')
9. matches = transcript.text.match(pattern)
10. fillerWordCount = matches ? matches.length : 0
11. pauseCount = 0
12. If transcript has words array with length > 1:
   - For i from 1 to words.length - 1:
    - gap = words[i]. offset - (words[i-1].offset + words[i-1].duration)
    - If gap > 500: pauseCount++
13. averageConfidence = transcript.confidence
14. speechAnalysis = { speechRate, fillerWordCount, pauseCount, averageConfidence, generatedAt: new Date() }
15. Log info "Speech analysis complete" with { speechId: speech. id, correlationId, speechRate: speechRate.toFixed(1), fillerWordCount, pauseCount, averageConfidence: averageConfidence.toFixed(2) }
16. Return speechAnalysis
```

**generateAIFeedback(speech, correlationId)**
```
1.  If speech.audioMetadata is null: throw Error("AudioMetadata not found")
2. If speech.transcript is null: throw Error("Transcript not found")
3. If speech.speechAnalysis is null: throw Error("SpeechAnalysis not found")
4. audioMetadata = speech. audioMetadata
5. transcript = speech.transcript
6. speechAnalysis = speech.speechAnalysis
7. Log info "Starting AI feedback generation" with { speechId: speech.id, correlationId }
8. systemPrompt = "You are an expert speech coach providing detailed actionable feedback on presentations.  Analyze the transcript and calculated metrics then provide structured JSON feedback that will help the speaker improve their public speaking skills. Be specific, balanced, and actionable in your assessment."
9. userPrompt = `
Analyze this speech and provide comprehensive feedback. 

**Transcript:**
${transcript.text}

**Calculated Metrics (use these in your assessment):**
- Duration: ${Math.round(audioMetadata.duration / 60)} minutes
- Word count: ${transcript.wordCount} words
- Speech rate: ${speechAnalysis.speechRate.toFixed(1)} wpm (ideal 120-160 wpm)
- Filler words: ${speechAnalysis. fillerWordCount} occurrences
- Significant pauses: ${speechAnalysis. pauseCount}
- Transcription confidence: ${(speechAnalysis.averageConfidence * 100).toFixed(0)}% (proxy for clarity)

**Required JSON Response Format:**
{
  "overallScore": <number 0-10>,
  "pacingScore": <number 0-10 based on speech rate and pauses>,
  "toneScore": <number 0-10 inferred from language energy>,
  "clarityScore": <number 0-10 considering confidence and coherence>,
  "sentimentScore": <number -1 to 1 emotional tone>,
  "languageComplexity": <number 0-10 vocabulary sophistication>,
  "comments": "<string 150-300 words referencing transcript>",
  "strengths": ["<specific strength 1>", "<strength 2>", "<strength 3>"],
  "improvements": ["<specific improvement 1>", "<improvement 2>", "<improvement 3>"],
  "recommendations": ["<actionable step 1>", "<step 2>", "<step 3>"]
}

**Scoring Guidelines:**
- pacingScore: 9-10 excellent variation, 7-8 good pacing, 5-6 some issues, 0-4 significant problems
- toneScore: 9-10 highly engaging, 7-8 good engagement, 5-6 somewhat monotone, 0-4 flat delivery
- clarityScore: 9-10 crystal clear, 7-8 clear with minor issues, 5-6 some confusion, 0-4 difficult to follow
- sentimentScore: +0.5 to +1.0 very positive, 0 to +0.5 mildly positive, -0.5 to 0 mildly negative, -1.0 to -0.5 very negative
- languageComplexity: 9-10 sophisticated, 7-8 above-average, 5-6 moderate, 0-4 simple

Be specific by referencing actual transcript phrases.  Be balanced.  Be actionable. 
`
10. response = azureOpenAIService.chat. completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
    max_tokens: 2000
   }) and await
11. feedbackData = JSON.parse(response.choices[0].message.content)
12.  Validate feedbackData has required fields: overallScore, pacingScore, toneScore, clarityScore, sentimentScore, languageComplexity, comments, strengths, improvements, recommendations
13.  Validate score ranges: all scores 0-10, sentimentScore -1 to 1
14.  Validate array lengths: strengths/improvements/recommendations 3-5 items each
15. If validation fails: throw Error("Invalid feedback structure from AI")
16. aiFeedback = AIFeedback.create({
    id: uuid. v4(),
    speechId: speech.id,
    feedbackType: 'AI',
    overallScore: feedbackData.overallScore,
    pacingScore: feedbackData.pacingScore,
    toneScore: feedbackData.toneScore,
    clarityScore: feedbackData.clarityScore,
    sentimentScore: feedbackData.sentimentScore,
    languageComplexity: feedbackData.languageComplexity,
    comments: feedbackData.comments,
    strengths: feedbackData. strengths,
    improvements: feedbackData.improvements,
    recommendations: feedbackData.recommendations,
    modelVersion: response.model,
    createdAt: new Date(),
    updatedAt: new Date()
   }) and await
17. Log info "Feedback generation complete" with { speechId: speech.id, correlationId, overallScore: aiFeedback.overallScore, modelVersion: aiFeedback.modelVersion }
18. Return aiFeedback
```

---

### AzureStorageService Methods

**uploadAudio(file, correlationId)**
```
1. blobName = `speech-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(file.originalname) || '.webm'}`
2. blobServiceClient = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING)
3.  containerClient = blobServiceClient.getContainerClient(process.env.AZURE_STORAGE_CONTAINER_NAME)
4. blockBlobClient = containerClient.getBlockBlobClient(blobName)
5. blockBlobClient.uploadData(file.buffer, { blobHTTPHeaders: { blobContentType: file.mimetype } }) and await
6. Log info "Audio uploaded" with { blobName, fileSize: file.size, correlationId }
7. Return { blobName, url: blockBlobClient.url, uploadedAt: new Date() }
```

**generateSasUrl(blobName, ttlSeconds = 600, correlationId)**
```
1. blobServiceClient = BlobServiceClient.fromConnectionString(process.env. AZURE_STORAGE_CONNECTION_STRING)
2. containerClient = blobServiceClient.getContainerClient(process.env.AZURE_STORAGE_CONTAINER_NAME)
3. blobClient = containerClient.getBlobClient(blobName)
4. expiresOn = new Date(Date.now() + ttlSeconds * 1000)
5. sasToken = generateBlobSASQueryParameters({
    containerName: process.env.AZURE_STORAGE_CONTAINER_NAME,
    blobName,
    permissions: BlobSASPermissions.parse('r'),
    expiresOn,
    credential: new StorageSharedKeyCredential(accountName, accountKey)
  }). toString()
6. sasUrl = `${blobClient.url}?${sasToken}`
7. Log info "SAS URL generated" with { blobName, correlationId, expiresOn: expiresOn.toISOString(), ttlSeconds }
8. Return sasUrl
```

**deleteAudio(blobName, correlationId)**
```
1. blobServiceClient = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING)
2. containerClient = blobServiceClient.getContainerClient(process.env. AZURE_STORAGE_CONTAINER_NAME)
3. blobClient = containerClient.getBlobClient(blobName)
4. blobClient.deleteIfExists() and await
5.  Log info "Audio blob deleted" with { blobName, correlationId }
```

---

## Appendix C: API Endpoint Specifications

### POST /api/speeches/upload

**Request:**
- Content-Type: multipart/form-data
- Fields:
  - file: File (required, max 100MB, types: audio/mp3, audio/wav, audio/m4a, audio/ogg, audio/webm)
  - title: String (required, maxLength 200)
  - description: String (optional, maxLength 1000)

**Validation:**
```
1. If file is undefined: return 400 "Audio file required"
2. If file. size > 104857600: return 400 "File size exceeds 100MB limit"
3. Extract extension from file.originalname
4. If extension not in ['.mp3', '.wav', '. m4a', '.ogg', '.webm']: return 400 "Unsupported audio format"
5. Extract duration using music-metadata library
6. If extraction fails: return 400 "Unable to read audio metadata"
7. If duration < 10: return 400 "Audio must be at least 10 seconds"
8.  Fetch user = User.findOne({ userId: req.user.userId })
9. If duration > user.recordingMaxMinutes * 60: return 400 "Audio exceeds maximum duration limit"
10. If title is empty or title.length > 200: return 400 "Title required and must be <= 200 characters"
11.  If description provided and description.length > 1000: return 400 "Description must be <= 1000 characters"
```

**Implementation:**
```
1. Validate request (see above)
2. speechId = uuid.v4()
3. uploadResult = azureStorageService.uploadAudio(file, req.correlationId) and await
4. audioMetadata = {
     filePath: uploadResult.blobName,
     format: extension. toUpperCase(),
     fileSize: file.size,
     duration: extractedDuration,
     sampleRate: extractedSampleRate or null,
     uploadedAt: uploadResult.uploadedAt
   }
5. speech = Speech.create({
     id: speechId,
     userId: req.user.userId,
     title: req.body.title,
     description: req.body.description or null,
     recordDate: new Date(),
     status: 'uploaded',
     audioMetadata,
     transcript: null,
     speechAnalysis: null,
     isDeleted: false,
     lastStageTimestamps: { uploaded: new Date() },
     createdAt: new Date(),
     updatedAt: new Date()
   }) and await
6. queueService.enqueue(speechId, req.user.userId, req.correlationId) and await
7. Log info "Speech uploaded and enqueued" with { speechId, userId: req.user.userId, correlationId: req.correlationId, fileSize: file.size, duration: extractedDuration }
8. Return 201 { speechId, status: 'uploaded', message: 'Speech uploaded successfully and queued for processing' }
```

**Response 201:**
```json
{
  "speechId": "uuid-string",
  "status": "uploaded",
  "message": "Speech uploaded successfully and queued for processing"
}
```

---

### GET /api/speeches/:id

**Authorization:**
```
1. speech = Speech.findOne({ id: req.params.id, isDeleted: false })
2.  If speech is null: return 404 "Speech not found"
3. If speech.userId !== req.user.userId: return 403 "Forbidden"
```

**Response 200:**
```json
{
  "id": "uuid",
  "userId": "user-id",
  "title": "string",
  "description": "string or null",
  "recordDate": "ISO date",
  "status": "enum value",
  "audioMetadata": { } or null,
  "transcript": { } or null,
  "speechAnalysis": { } or null,
  "lastStageTimestamps": { },
  "createdAt": "ISO date",
  "updatedAt": "ISO date"
}
```

---

### GET /api/speeches/:id/status

**Response 200:**
```json
{
  "id": "uuid",
  "status": "enum value",
  "lastStageTimestamps": { },
  "updatedAt": "ISO date"
}
```

---

### GET /api/speeches/:id/audio-url

**Query Parameters:**
- ttl: Number (optional, default 600, max 3600)

**Implementation:**
```
1.  Validate ttl <= 3600
2.  Authorize user owns speech
3. If speech. audioMetadata is null: return 404 "Audio not available"
4. sasUrl = azureStorageService.generateSasUrl(speech.audioMetadata.filePath, ttl, req.correlationId) and await
5. Return 200 { url: sasUrl, expiresIn: ttl }
```

**Response 200:**
```json
{
  "url": "https://blob.url? sas-token",
  "expiresIn": 600
}
```

---

### PATCH /api/speeches/:id

**Request Body:**
```json
{
  "title": "string (optional, maxLength 200)",
  "description": "string (optional, maxLength 1000)"
}
```

**Validation:**
```
1. If title provided: check not empty and length <= 200
2. If description provided: check length <= 1000
```

**Response 200:** Updated speech object

---

### DELETE /api/speeches/:id? permanent=true

**Query Parameters:**
- permanent: Boolean (optional, default false)

**Soft Delete (permanent=false):**
```
1.  Fetch user. dataRetentionDays
2. retainedUntil = new Date(Date.now() + user.dataRetentionDays * 24 * 60 * 60 * 1000)
3. speech. isDeleted = true
4.  speech.deletedAt = new Date()
5. speech.retainedUntil = retainedUntil
6. speech.save()
7. Return 200 { message: "Speech marked for deletion" }
```

**Permanent Delete (permanent=true):**
```
1. Begin transaction
2. ProcessingJob.deleteOne({ speechId: speech.id })
3. If speech.audioMetadata exists: azureStorageService.deleteAudio(speech.audioMetadata.filePath, req.correlationId)
4.  Feedback.deleteMany({ speechId: speech.id })
5. Speech.deleteOne({ id: speech. id })
6.  Commit transaction
7. Return 200 { message: "Speech permanently deleted" }
```

---

### POST /api/speeches/:id/restore

**Implementation:**
```
1. speech = Speech.findOne({ id: req.params.id, userId: req.user.userId, isDeleted: true })
2. If speech is null: return 404 "Deleted speech not found"
3. If new Date() > speech.retainedUntil: return 400 "Speech retention period expired"
4. speech.isDeleted = false
5. speech.deletedAt = null
6. speech.retainedUntil = null
7. speech.updatedAt = new Date()
8. speech.save()
9.  Return 200 with restored speech object
```

---

### POST /api/speeches/:id/retry

**Implementation:**
```
1. speech = Speech.findOne({ id: req.params.id, userId: req.user.userId, isDeleted: false })
2. If speech is null: return 404
3. job = ProcessingJob.findOne({ speechId: speech.id })
4. If job exists and job.status !== 'failed': return 400 "Cannot retry, job is not in failed state"
5. If job exists: ProcessingJob.deleteOne({ _id: job._id })
6. speech.status = 'uploaded'
7. speech.lastAttempt = {}
8. speech.updatedAt = new Date()
9. speech.save()
10.  queueService.enqueue(speech. id, speech.userId, req.correlationId) and await
11. Return 200 { message: "Speech retry initiated", speechId: speech.id }
```

---

### GET /api/speeches

**Query Parameters:**
- page: Number (default 1, min 1)
- limit: Number (default 20, min 1, max 100)
- status: String (optional, enum value)
- includeDeleted: Boolean (default false)

**Implementation:**
```
1. filter = { userId: req.user.userId }
2. If includeDeleted is false: filter.isDeleted = false
3. If status provided and valid: filter.status = status
4. skip = (page - 1) * limit
5. speeches = Speech.find(filter). sort({ createdAt: -1 }).skip(skip).limit(limit). select('-transcript. text')
6. totalCount = Speech.countDocuments(filter)
7. totalPages = Math.ceil(totalCount / limit)
8. Return 200 { speeches, pagination: { page, limit, totalCount, totalPages } }
```

---

### GET /api/speeches/:speechId/feedback

**Implementation:**
```
1. speech = Speech.findOne({ id: req.params.speechId, userId: req.user.userId, isDeleted: false }). select('id userId')
2. If speech is null: return 404 "Speech not found"
3. feedback = Feedback.findOne({ speechId: req.params.speechId, feedbackType: 'AI' })
4. If feedback is null: return 200 { feedback: null, message: "Feedback not ready yet" }
5. Return 200 { feedback }
```

**Response 200:**
```json
{
  "feedback": {
    "id": "uuid",
    "speechId": "uuid",
    "feedbackType": "AI",
    "overallScore": 8. 5,
    "pacingScore": 8,
    "toneScore": 9,
    "clarityScore": 8,
    "sentimentScore": 0. 7,
    "languageComplexity": 7,
    "comments": ".. .",
    "strengths": ["...", "...", "..."],
    "improvements": ["...", "...", "..."],
    "recommendations": ["...", ".. .", "..."],
    "modelVersion": "gpt-4-turbo-2024-04-09",
    "createdAt": "ISO date",
    "updatedAt": "ISO date"
  }
}
```

Or if not ready:
```json
{
  "feedback": null,
  "message": "Feedback not ready yet"
}
```

---

## Appendix D: Frontend Component Specifications
### Dashboard Component

**Props:** None (page component)

**State:**
```typescript
speeches: Speech[]
loading: boolean
error: string | null
searchQuery: string
statusFilter: string
```

**Effects:**
```
useEffect on mount:
  - setLoading(true)
  - api.speeches.getSpeeches()
  - setSpeeches(response.speeches)
  - setLoading(false)
  - catch: setError(error. message)
```

**Handlers:**
```
handleSearch(query):
  - setSearchQuery(query)
  - Debounce 300ms
  - Call api with search filter

handleStatusFilter(status):
  - setStatusFilter(status)
  - Refresh list with filter

handleDelete(id):
  - Show confirmation modal
  - If confirmed: api.speeches.deleteSpeech(id)
  - Refresh list
```

**Layout (Tailwind classes):**
```jsx
<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
  <h1 className="text-3xl font-bold text-gray-900 mb-8">My Speeches</h1>
  
  <div className="flex justify-between items-center mb-6">
    <input className="w-96 px-4 py-2 border rounded-lg" placeholder="Search..." />
    <div className="flex gap-3">
      <button className="px-4 py-2 bg-blue-600 text-white rounded-lg">Record New</button>
      <button className="px-4 py-2 bg-gray-600 text-white rounded-lg">Upload File</button>
    </div>
  </div>
  
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {speeches.map(speech => <RecordingCard key={speech.id} speech={speech} onDelete={handleDelete} />)}
  </div>
</div>
```

---

### RecordingCard Component

**Props:**
```typescript
speech: Speech
onDelete: (id: string) => void
```

**Layout:**
```jsx
<div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200 hover:shadow-md transition cursor-pointer">
  <div className="flex justify-between items-start mb-4">
    <h3 className="text-lg font-semibold text-gray-900">{speech.title}</h3>
    <StatusBadge status={speech.status} />
  </div>
  
  <div className="flex gap-4 text-sm text-gray-600 mb-4">
    <span>{formatDate(speech.recordDate)}</span>
    {speech.audioMetadata && <span>{formatDuration(speech.audioMetadata. duration)}</span>}
  </div>
  
  {speech.status === 'generating_feedback' && speech.speechAnalysis && (
    <div className="flex gap-2 mb-4">
      <span className="px-2 py-1 bg-gray-100 text-xs rounded">{speech.speechAnalysis.speechRate. toFixed(0)} wpm</span>
      <span className="px-2 py-1 bg-gray-100 text-xs rounded">{speech. speechAnalysis.fillerWordCount} fillers</span>
    </div>
  )}
  
  <div className="flex justify-end gap-2">
    <button className="text-blue-600 hover:text-blue-700 text-sm">View</button>
    <button className="text-red-600 hover:text-red-700 text-sm" onClick={(e) => { e.stopPropagation(); onDelete(speech.id); }}>Delete</button>
  </div>
</div>
```

---

### StatusBadge Component

**Props:**
```typescript
status: string
```

**Color/Icon Mapping:**
```
staging: gray-100 text-gray-800
uploaded: gray-100 text-gray-800
transcribing: yellow-100 text-yellow-800 + spinner icon
analyzing: yellow-100 text-yellow-800 + spinner icon
generating_feedback: yellow-100 text-yellow-800 + spinner icon
feedback_ready: green-100 text-green-800 + checkmark icon
archived: gray-100 text-gray-600
failed: red-100 text-red-800 + x icon
```

**Layout:**
```jsx
<span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClass}`}>
  {icon && <Icon className="mr-1" />}
  {statusText}
</span>
```

---

### RecordingDetail Component

**Props:** None (page, gets speechId from useParams)

**State:**
```typescript
speech: Speech | null
feedback: Feedback | null
loading: boolean
error: string | null
activeTab: 'Feedback' | 'Transcript' | 'Metrics'
```

**Effects:**
```
useEffect on mount:
  - Fetch speech = api.speeches.getSpeech(speechId)
  - If speech. status === 'feedback_ready': fetch feedback = api.feedback.getFeedback(speechId)

usePolling:
  - Enabled if speech.status !== 'feedback_ready'
  - Interval 10000ms
  - QueryFn: api.speeches.getSpeechStatus(speechId)
  - OnUpdate: update speech state
  - If status changes to 'feedback_ready': fetch feedback
```

**Layout:**
```jsx
<div className="max-w-7xl mx-auto px-4 py-8">
  <nav className="mb-6">Back to Dashboard</nav>
  
  <div className="mb-6">
    <h1 className="text-3xl font-bold mb-2">{speech. title}</h1>
    <div className="flex items-center gap-4">
      <StatusBadge status={speech.status} />
      <span>{formatDate(speech.recordDate)}</span>
      {speech.audioMetadata && <span>{formatDuration(speech. audioMetadata.duration)}</span>}
    </div>
  </div>
  
  <AudioPlayer speechId={speech.id} />
  
  <div className="border-b border-gray-200 mb-6">
    <nav className="flex gap-8">
      <button className={activeTab === 'Feedback' ?  'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600'}>Feedback</button>
      <button className={activeTab === 'Transcript' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600'}>Transcript</button>
      <button className={activeTab === 'Metrics' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600'}>Metrics</button>
    </nav>
  </div>
  
  {activeTab === 'Feedback' && (
    feedback ?  <FeedbackPanel feedback={feedback} /> : <p>Feedback not ready yet</p>
  )}
  
  {activeTab === 'Transcript' && speech.transcript && <TranscriptView transcript={speech.transcript} />}
  
  {activeTab === 'Metrics' && speech. speechAnalysis && <MetricsGrid speechAnalysis={speech.speechAnalysis} />}
</div>
```

---

### FeedbackPanel Component

**Props:**
```typescript
feedback: Feedback
```

**Layout:**
```jsx
<div className="space-y-8">
  <div className="bg-white rounded-lg p-6 shadow-sm">
    <div className="flex items-center justify-center">
      <div className="text-center">
        <div className="text-6xl font-bold text-blue-600">{feedback.overallScore.toFixed(1)}</div>
        <div className="text-gray-600 mt-2">Overall Score</div>
      </div>
    </div>
  </div>
  
  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
    <ScoreCard label="Pacing" score={feedback.pacingScore} />
    <ScoreCard label="Tone" score={feedback.toneScore} />
    <ScoreCard label="Clarity" score={feedback.clarityScore} />
    <ScoreCard label="Sentiment" score={(feedback.sentimentScore + 1) * 5} />
    <ScoreCard label="Complexity" score={feedback.languageComplexity} />
  </div>
  
  <div className="bg-white rounded-lg p-6 shadow-sm">
    <h2 className="text-xl font-semibold mb-4">Comments</h2>
    <p className="text-gray-700 whitespace-pre-wrap">{feedback.comments}</p>
  </div>
  
  <div className="bg-white rounded-lg p-6 shadow-sm">
    <h2 className="text-xl font-semibold mb-4 text-green-700">Strengths</h2>
    <ul className="space-y-2">
      {feedback.strengths. map((s, i) => <li key={i} className="flex items-start"><span className="text-green-600 mr-2">✓</span>{s}</li>)}
    </ul>
  </div>
  
  <div className="bg-white rounded-lg p-6 shadow-sm">
    <h2 className="text-xl font-semibold mb-4 text-yellow-700">Areas for Improvement</h2>
    <ul className="space-y-2">
      {feedback. improvements.map((i, idx) => <li key={idx} className="flex items-start"><span className="text-yellow-600 mr-2">! </span>{i}</li>)}
    </ul>
  </div>
  
  <div className="bg-white rounded-lg p-6 shadow-sm">
    <h2 className="text-xl font-semibold mb-4 text-blue-700">Recommendations</h2>
    <ul className="space-y-2">
      {feedback.recommendations.map((r, i) => <li key={i} className="flex items-start"><span className="text-blue-600 mr-2">→</span>{r}</li>)}
    </ul>
  </div>
</div>
```

---

### MetricsGrid Component

**Props:**
```typescript
speechAnalysis: SpeechAnalysis
```

**Layout:**
```jsx
<div className="grid grid-cols-2 md:grid-cols-4 gap-6">
  <MetricCard 
    label="Speech Rate" 
    value={`${speechAnalysis.speechRate. toFixed(0)} wpm`}
    color={speechAnalysis.speechRate >= 120 && speechAnalysis.speechRate <= 160 ? 'green' : 'yellow'}
    interpretation={speechAnalysis.speechRate >= 120 && speechAnalysis. speechRate <= 160 ? 'Excellent' : 'Needs Adjustment'}
  />
  
  <MetricCard 
    label="Filler Words" 
    value={speechAnalysis.fillerWordCount}
    color={speechAnalysis. fillerWordCount < 10 ? 'green' : speechAnalysis.fillerWordCount < 20 ? 'yellow' : 'red'}
    interpretation={speechAnalysis.fillerWordCount < 10 ? 'Excellent' : 'Needs Work'}
  />
  
  <MetricCard 
    label="Pauses" 
    value={speechAnalysis.pauseCount}
    color="gray"
  />
  
  <MetricCard 
    label="Confidence" 
    value={`${(speechAnalysis.averageConfidence * 100).toFixed(0)}%`}
    color={speechAnalysis.averageConfidence > 0.8 ? 'green' : 'yellow'}
  />
</div>
```

---

### TranscriptView Component

**Props:**
```typescript
transcript: Transcript
```

**Layout:**
```jsx
<div className="bg-white rounded-lg p-6 shadow-sm">
  <div className="flex justify-between items-center mb-4">
    <h2 className="text-xl font-semibold">Transcript</h2>
    <div className="text-sm text-gray-600">
      <span>{transcript.wordCount} words</span>
      <span className="ml-4">{(transcript.confidence * 100).toFixed(1)}% confidence</span>
    </div>
  </div>
  <div className="border-t pt-4">
    <div className="text-gray-800 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
      {transcript.text}
    </div>
  </div>
</div>
```

---

### AudioPlayer Component

**Props:**
```typescript
speechId: string
```

**State:**
```typescript
audioUrl: string | null
playing: boolean
currentTime: number
duration: number
volume: number
```

**Effects:**
```
useEffect on mount:
  - Fetch audioUrl = api.speeches.getAudioUrl(speechId)
  - Create audio element with audioUrl
  - Attach event listeners: timeupdate, durationchange, ended
  - Cleanup on unmount
```

**Layout:**
```jsx
<div className="bg-white rounded-lg p-4 shadow-sm flex items-center gap-4 mb-6">
  <button className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center">
    {playing ? <PauseIcon /> : <PlayIcon />}
  </button>
  
  <input 
    type="range" 
    className="flex-1" 
    value={currentTime} 
    max={duration}
    onChange={(e) => audio.currentTime = e.target. value}
  />
  
  <span className="text-sm text-gray-600">
    {formatDuration(currentTime)} / {formatDuration(duration)}
  </span>
  
  <button className="text-gray-600">
    <VolumeIcon />
  </button>
</div>
```

---

### usePolling Hook

**Parameters:**
```typescript
queryFn: () => Promise<any>
interval: number = 10000
enabled: boolean = true
onUpdate: (data: any) => void
```

**Implementation:**
```typescript
const [data, setData] = useState(null)
const [error, setError] = useState(null)
const [isPolling, setIsPolling] = useState(false)

useEffect(() => {
  if (!enabled) return
  
  setIsPolling(true)
  
  const poll = async () => {
    try {
      const result = await queryFn()
      setData(result)
      onUpdate(result)
    } catch (err) {
      setError(err)
    }
  }
  
  poll() // Initial call
  const intervalId = setInterval(poll, interval)
  
  return () => {
    clearInterval(intervalId)
    setIsPolling(false)
  }
}, [queryFn, interval, enabled])

return { data, error, isPolling }
```

---

### useRecorder Hook

**Parameters:**
```typescript
options: {
  maxDuration: number
  onDataAvailable: (chunk: Blob) => void
  onStop: (chunks: Blob[]) => void
}
```

**Implementation:**
```typescript
const [recording, setRecording] = useState(false)
const [paused, setPaused] = useState(false)
const [audioChunks, setAudioChunks] = useState<Blob[]>([])
const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
const [stream, setStream] = useState<MediaStream | null>(null)

const startRecording = async () => {
  const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true })
  setStream(mediaStream)
  
  const recorder = new MediaRecorder(mediaStream, { mimeType: 'audio/webm' })
  
  recorder.ondataavailable = (e) => {
    setAudioChunks(prev => [...prev, e.data])
    options.onDataAvailable(e. data)
  }
  
  recorder.onstop = () => {
    options.onStop(audioChunks)
  }
  
  recorder.start()
  setMediaRecorder(recorder)
  setRecording(true)
}

const pauseRecording = () => {
  mediaRecorder?.pause()
  setPaused(true)
}

const resumeRecording = () => {
  mediaRecorder?.resume()
  setPaused(false)
}

const stopRecording = () => {
  mediaRecorder?.stop()
  stream?.getTracks().forEach(track => track.stop())
  setRecording(false)
  setPaused(false)
}

useEffect(() => {
  return () => {
    if (mediaRecorder && recording) {
      stopRecording()
    }
  }
}, [])

return { recording, paused, audioChunks, startRecording, pauseRecording, resumeRecording, stopRecording }
```

---

### useAudioUpload Hook

**Parameters:**
```typescript
options: {
  onProgress: (progress: number) => void
  onSuccess: (data: any) => void
  onError: (error: Error) => void
}
```

**Implementation:**
```typescript
const [uploading, setUploading] = useState(false)
const [progress, setProgress] = useState(0)
const [error, setError] = useState<string | null>(null)

const upload = async (formData: FormData) => {
  setUploading(true)
  setProgress(0)
  setError(null)
  
  try {
    const response = await axios.post('/api/speeches/upload', formData, {
      onUploadProgress: (event) => {
        const pct = Math.round((event. loaded * 100) / event. total)
        setProgress(pct)
        options.onProgress(pct)
      }
    })
    
    options.onSuccess(response.data)
    setUploading(false)
  } catch (err) {
    const errorMsg = err.response?.data?.message || 'Upload failed'
    setError(errorMsg)
    options.onError(new Error(errorMsg))
    setUploading(false)
  }
}

return { upload, uploading, progress, error }
```

---

## Appendix E: Testing Specifications
### Backend Unit Tests

**queueService.test.ts:**
```
Test: enqueue creates new job with correct fields
Test: enqueue returns existing job if already queued (idempotency)
Test: claimNextJob returns oldest pending job (FIFO)
Test: claimNextJob increments attempts atomically
Test: claimNextJob returns null if no pending jobs
Test: completeJob sets status to complete
Test: failJob sets status to pending if attempts < 3
Test: failJob sets status to failed if attempts >= 3
Test: findStuckJobs returns jobs with stale updatedAt
Test: resetJob sets status to pending
```

**speechProcessingService.test.ts:**
```
Test: processSpeech executes all 3 stages successfully
Test: transcribeAudio calls Azure STT and creates Transcript
Test: transcribeAudio throws error if audioMetadata missing
Test: calculateSpeechAnalysis calculates correct speechRate
Test: calculateSpeechAnalysis counts filler words correctly
Test: calculateSpeechAnalysis calculates pauseCount from word timestamps
Test: generateAIFeedback calls OpenAI with transcript and metrics
Test: generateAIFeedback validates response structure
Test: generateAIFeedback throws on invalid JSON
Test: processSpeech updates lastAttempt on error
```

**azureStorageService.test.ts:**
```
Test: uploadAudio generates unique blob name
Test: uploadAudio uploads with correct content type
Test: generateSasUrl creates read-only SAS token
Test: generateSasUrl respects TTL parameter
Test: deleteAudio calls deleteIfExists
```

### Backend Integration Tests

**speeches.test.ts:**
```
Test: POST /upload creates Speech and enqueues job, returns 201
Test: POST /upload validates file size max 100MB
Test: POST /upload validates duration min 10s
Test: POST /upload returns 400 if title empty
Test: GET /:id returns speech with embedded objects
Test: GET /:id returns 404 if not found
Test: GET /:id returns 403 if user doesn't own speech
Test: GET /:id/status returns only status and timestamps
Test: GET /:id/audio-url generates SAS URL
Test: PATCH /:id updates title and description
Test: DELETE /:id with permanent=false soft deletes
Test: DELETE /:id with permanent=true cascades deletion
Test: POST /:id/restore restores soft-deleted speech
Test: POST /:id/retry creates new pending job
Test: GET / returns paginated list with filters
```

**processingWorker.test.ts:**
```
Test: Worker claims oldest pending job (FIFO)
Test: Worker increments attempts on claim
Test: Worker processes job successfully and marks complete
Test: Worker handles error and marks failed after 3 attempts
Test: Worker retries job by marking pending if attempts < 3
Test: Multiple workers don't claim same job (atomic test)
```

### Frontend Unit Tests

**usePolling.test.ts:**
```
Test: Hook calls queryFn immediately if enabled
Test: Hook calls queryFn every interval
Test: Hook stops polling if enabled=false
Test: Hook invokes onUpdate callback
Test: Hook cleans up interval on unmount
```

**useRecorder.test.ts:**
```
Test: startRecording calls getUserMedia
Test: startRecording creates MediaRecorder
Test: pauseRecording calls pause()
Test: resumeRecording calls resume()
Test: stopRecording stops tracks
Test: ondataavailable collects chunks
```

**StatusBadge.test.tsx:**
```
Test: Renders correct text for each status
Test: Applies correct color classes
Test: Shows spinner for processing statuses
Test: Shows checkmark for feedback_ready
Test: Shows x icon for failed
```

### Frontend Integration Tests

**Dashboard.test.tsx:**
```
Test: Fetches and displays speeches on mount
Test: Displays empty state if no speeches
Test: Opens RecordingModal on Record button click
Test: Opens UploadModal on Upload button click
Test: Filters by search query
Test: Filters by status dropdown
Test: Navigates to detail on card click
Test: Deletes speech with confirmation
```

**RecordingDetail.test.tsx:**
```
Test: Fetches speech and feedback on mount
Test: Displays loading state
Test: Polls status every 10s if not feedback_ready
Test: Stops polling when status=feedback_ready
Test: Fetches feedback when ready
Test: Displays FeedbackPanel when available
Test: Shows "not ready" message if feedback=null
Test: Switches tab content
Test: Generates SAS URL for audio player
```

---

## Appendix F: Environment Variables

### Backend .env.example

```
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://mongodb:27017/speech_trainer
JWT_SECRET=your-jwt-secret-min-32-chars
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=... 
AZURE_STORAGE_CONTAINER_NAME=audio-recordings
AZURE_STT_KEY=your-azure-stt-subscription-key
AZURE_STT_REGION=eastus
AZURE_OPENAI_ENDPOINT=https://your-resource. openai.azure.com/
AZURE_OPENAI_KEY=your-azure-openai-api-key
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_FROM=noreply@speechtrainer.com
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

### Frontend .env.example

```
VITE_API_BASE_URL=http://localhost:3001
```
