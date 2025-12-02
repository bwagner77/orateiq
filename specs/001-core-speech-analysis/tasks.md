# Tasks: Feature 001 — Core Speech Analysis

Feature: Core Speech Analysis (from plan.md)

Dependencies & Order
- Foundational → US1 → US2 → US3 → US4

Parallel Execution Examples
- [P] Backend models/services and frontend hooks/components can proceed independently.

Implementation Strategy
- MVP first: US1 only (upload + status + polling). Incrementally add analysis and feedback.

---

## Phase 1: Setup (T001–T006)

Goal: Initialize backend, frontend, tests, and Docker.
Independent Test Criteria: Backend health 200; frontend dev server runs.

- [X] T001 Create backend project scaffolding in `backend/`
  - Input/Return: n/a; Return: runnable project
  - Logic: Init Node+TS; add tsconfig, package.json scripts
  - Reference: Appendix F — env; Plan — file list
  - Tests: `npm run build` succeeds; `npm run dev` starts
  - Done when: Backend builds and starts locally
  - File: backend/

- [X] T002 Create frontend project scaffolding in `frontend/`
  - Input/Return: n/a; Return: runnable project
  - Logic: Init React+Vite+TS; add Tailwind config
  - Reference: Appendix D — components/hooks; Plan — file list
  - Tests: `npm run dev` shows starter page
  - Done when: Frontend dev server runs
  - File: frontend/

- [X] T003 Add Docker Compose services in `docker-compose.yml`
  - Input/Return: n/a; Return: compose services up
  - Logic: mongodb, backend-api, backend-worker, frontend services
  - Reference: Plan — Docker and DevOps Configuration
  - Tests: `docker compose up` starts all
  - Done when: All containers healthy
  - File: docker-compose.yml

- [X] T004 Configure ESLint/Prettier in `backend/.eslintrc.json`, `frontend/.eslintrc.json`
  - Input/Return: n/a; Return: lintable projects
  - Logic: Add rules and scripts; Prettier config
  - Reference: Plan — DevOps Configuration
  - Tests: `npm run lint` passes
  - Done when: Lint passes with no errors
  - File: backend/.eslintrc.json, frontend/.eslintrc.json

- [X] T005 Configure Jest/Vitest in `backend/jest.config.js`, `frontend/vitest.config.ts`
  - Input/Return: n/a; Return: test runners configured
  - Logic: Setup ts-jest for backend; RTL for frontend
  - Reference: Appendix E — Testing Specifications
  - Tests: Sample test runs green
  - Done when: Test commands succeed
  - File: backend/jest.config.js, frontend/vitest.config.ts

- [X] T006 Add environment examples in `backend/.env.example`, `frontend/.env.example`
  - Input/Return: n/a; Return: env example files
  - Logic: Populate keys per Appendix F
  - Reference: Appendix F — Backend/Frontend env
  - Tests: Env loaded without missing keys
  - Done when: .env.example files present and complete
  - File: backend/.env.example, frontend/.env.example

---

## Phase 2: Foundational (T007–T016)

Goal: Core infrastructure shared by all stories.
Independent Test Criteria: DB connects; auth guards routes; logs have correlationId.

- [X] T007 [P] Implement MongoDB connection in `backend/src/config/db.ts`
  - Input/Return: `uri: string`; Return: `mongoose.Connection`
  - Logic: Connect with retry/backoff; export connection
  - Reference: General plan — Backend config
  - Tests: Connects to local Mongo; handles bad URI
  - Done when: App boots and connects reliably
  - File: backend/src/config/db.ts

- [X] T008 [P] Implement env loader in `backend/src/config/env.ts`
  - Input/Return: n/a; Return: typed config object
  - Logic: Load from process.env; validate required keys
  - Reference: Appendix F — env vars
  - Tests: Missing key throws; defaults apply
  - Done when: Services consume typed env
  - File: backend/src/config/env.ts

- [X] T009 [P] Implement logger with correlationId in `backend/src/utils/logger.ts`
  - Input/Return: `correlationId?: string`; Return: logger instance
  - Logic: pino with base fields; child logger per request
  - Reference: Plan — Observability
  - Tests: Logs include correlationId
  - Done when: Routes/services emit structured logs
  - File: backend/src/utils/logger.ts

- [X] T010 Implement Express app in `backend/src/app.ts`
  - Input/Return: n/a; Return: `Express.Application`
  - Logic: mount middlewares and routes; health endpoint
  - Reference: Plan — Project structure
  - Tests: Health returns 200
  - Done when: App starts and serves routes
  - File: backend/src/app.ts

- [X] T011 [P] Implement auth middleware in `backend/src/middleware/authenticate.ts`
  - Input/Return: `req,res,next`; Return: `void`
  - Logic: Verify JWT; attach `req.user`
  - Reference: Plan — Auth: JWT
  - Tests: 401 on missing/invalid; sets user on valid
  - Done when: Protected routes require auth
  - File: backend/src/middleware/authenticate.ts

- [X] T012 [P] Implement correlationId middleware in `backend/src/middleware/correlationId.ts`
  - Input/Return: `req,res,next`; Return: `void`
  - Logic: Generate/propagate correlationId; attach to req and logger
  - Reference: Plan — Observability
  - Tests: Present on all requests
  - Done when: Logs include correlationId
  - File: backend/src/middleware/correlationId.ts

- [X] T013 [P] Implement error handler in `backend/src/middleware/errorHandler.ts`
  - Input/Return: `err,req,res,next`; Return: `void`
  - Logic: Standardize 4xx/5xx payload; log errors
  - Reference: Plan — Middleware
  - Tests: Formats error responses
  - Done when: Consistent error payloads
  - File: backend/src/middleware/errorHandler.ts

- [X] T014 Wire server bootstrap in `backend/src/server.ts`
  - Input/Return: n/a; Return: HTTP server instance
  - Logic: Load env; connect DB; start app
  - Reference: Plan — Project structure
  - Tests: Starts on configured port
  - Done when: Server listens and logs
  - File: backend/src/server.ts

- [X] T015 [P] Implement API client base in `frontend/src/api/client.ts`
  - Input/Return: baseURL; Return: axios instance
  - Logic: Set interceptors; error handling
  - Reference: Appendix D — hooks/pages
  - Tests: Interceptor adds headers
  - Done when: Clients reuse base
  - File: frontend/src/api/client.ts

- [X] T016 [P] Implement format utils in `frontend/src/utils/formatDate.ts`, `frontend/src/utils/formatDuration.ts`
  - Input/Return: date|seconds; Return: formatted strings
  - Logic: locale date; mm:ss duration
  - Reference: Appendix D — components
  - Tests: Formatting outputs correct
  - Done when: Components use utils
  - File: frontend/src/utils/formatDate.ts, frontend/src/utils/formatDuration.ts

---

## Phase 3: US1 Upload & Status (T017–T070)

Story Goal: Upload audio and track status.
Independent Test Criteria: Upload returns 201 and enqueues job; status reflects stages; frontend polls and updates UI.

- [X] T017 [P] [US1] Implement `Speech` model in `backend/src/models/Speech.ts`
  - Input/Return: n/a; Return: `SpeechModel`
  - Logic: Define schema and instance methods per Appendix A
  - Reference: Appendix A — Speech Model
  - Tests: Validations and instance methods
  - Done when: Model aligns with spec
  - File: backend/src/models/Speech.ts

- [X] T018 [P] [US1] Implement `ProcessingJob` model in `backend/src/models/ProcessingJob.ts`
  - Input/Return: n/a; Return: `ProcessingJobModel`
  - Logic: Schema with indexes; status/attempts
  - Reference: Appendix A — ProcessingJob Model
  - Tests: Indexes and defaults
  - Done when: Model aligns with spec
  - File: backend/src/models/ProcessingJob.ts

- [X] T019 [P] [US1] AzureStorageService.uploadAudio() in `backend/src/services/azureStorageService.ts`
  - Input/Return: `file: Express.Multer.File, correlationId: string`; Return: `{ blobName, url, uploadedAt }`
  - Logic: Generate blobName; upload with content type; log
  - Reference: Appendix B — AzureStorageService.uploadAudio 1–7
  - Tests: Unique name; type set; upload called
  - Done when: Unit tests pass
  - File: backend/src/services/azureStorageService.ts

- [X] T020 [P] [US1] AzureStorageService.generateSasUrl() in `backend/src/services/azureStorageService.ts`
  - Input/Return: `blobName: string, ttlSeconds?: number, correlationId: string`; Return: `string`
  - Logic: Build read-only SAS URL; default TTL 600
  - Reference: Appendix B — generateSasUrl 1–8
  - Tests: TTL respected; read-only permissions
  - Done when: Unit tests pass
  - File: backend/src/services/azureStorageService.ts

- [X] T021 [P] [US1] AzureStorageService.deleteAudio() in `backend/src/services/azureStorageService.ts`
  - Input/Return: `blobName: string, correlationId: string`; Return: `Promise<void>`
  - Logic: deleteIfExists; log
  - Reference: Appendix B — deleteAudio 1–5
  - Tests: Invokes delete; logs
  - Done when: Unit tests pass
  - File: backend/src/services/azureStorageService.ts

- [X] T022 [P] [US1] QueueService.enqueue() in `backend/src/services/queueService.ts`
  - Input/Return: `speechId: string, userId: string, correlationId: string`; Return: `ProcessingJob`
  - Logic: Idempotent find; create pending; log
  - Reference: Appendix B — QueueService.enqueue 1–5
  - Tests: Creates job; returns existing; idempotency
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T023 [P] [US1] QueueService.claimNextJob() in `backend/src/services/queueService.ts`
  - Input/Return: none; Return: `ProcessingJob | null`
  - Logic: findOneAndUpdate pending; atomic `$inc`; FIFO sort; log waitTime
  - Reference: Appendix B — claimNextJob 1–3
  - Tests: FIFO claim; attempts increment; null when none
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T024 [P] [US1] QueueService.completeJob() in `backend/src/services/queueService.ts`
  - Input/Return: `jobId: string, correlationId: string`; Return: `Promise<void>`
  - Logic: status=complete; completedAt; updatedAt; log
  - Reference: Appendix B — completeJob 1–2
  - Tests: Status/ts updated; log recorded
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T025 [P] [US1] QueueService.failJob() in `backend/src/services/queueService.ts`
  - Input/Return: `jobId: string, error: Error, correlationId: string`; Return: `Promise<void>`
  - Logic: if attempts ≥3 → failed + lastError; else → pending + lastError; save; log
  - Reference: Appendix B — failJob 1–6
  - Tests: Pending vs failed paths; lastError persists
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T026 [P] [US1] QueueService.findStuckJobs() in `backend/src/services/queueService.ts`
  - Input/Return: `staleThresholdMinutes?: number`; Return: `ProcessingJob[]`
  - Logic: query processing older than threshold; attempts <3
  - Reference: Appendix B — findStuckJobs 1–3
  - Tests: Returns correct set
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T027 [P] [US1] QueueService.resetJob() in `backend/src/services/queueService.ts`
  - Input/Return: `jobId: string, correlationId: string`; Return: `Promise<void>`
  - Logic: status=pending; clear startedAt; updatedAt; log
  - Reference: Appendix B — resetJob 1–2
  - Tests: Status reset; timestamp updated
  - Done when: Unit tests pass
  - File: backend/src/services/queueService.ts

- [X] T028 [US1] Upload endpoint validation in `backend/src/routes/speeches.ts`
  - Input/Return: multipart form; Return: 400 on invalid
  - Logic: size ≤100MB; ext whitelist; duration 10–1800; title ≤200; description ≤1000; user limit
  - Reference: Appendix C — POST /upload Validation 1–11
  - Tests: 400 for each invalid case
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T029 [US1] Upload endpoint authorization in `backend/src/routes/speeches.ts`
  - Input/Return: JWT auth; Return: 401/403
  - Logic: require auth; associate userId on Speech
  - Reference: Appendix C — POST /upload
  - Tests: 401 unauth; created speech has owner
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T030 [US1] Upload endpoint business logic in `backend/src/routes/speeches.ts`
  - Input/Return: file+fields; Return: 201 payload
  - Logic: speechId; Azure upload; build audioMetadata; create Speech; enqueue job
  - Reference: Appendix C — POST /upload Implementation 1–8
  - Tests: Enqueue called; status 'uploaded'
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T031 [US1] Upload endpoint response formatting in `backend/src/routes/speeches.ts`
  - Input/Return: n/a; Return: `{ speechId, status, message }`
  - Logic: format response per spec
  - Reference: Appendix C — Response 201
  - Tests: Keys/values exact
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

 - [X] T032 [US1] Upload endpoint integration tests in `backend/tests/integration/api/speeches.upload.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: success; size>100MB; duration<10; title empty; bad ext
  - Reference: Appendix E — speeches.test.ts
  - Tests: Cover listed cases
  - Done when: All green
  - File: backend/tests/integration/api/speeches.upload.test.ts

 - [X] T033 [US1] Status endpoint authorization in `backend/src/routes/speeches.ts`
  - Input/Return: JWT; Return: 404/403
  - Logic: own speech; handle not found
  - Reference: Appendix C — GET /:id/status
  - Tests: 404/403/200
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

 - [X] T034 [US1] Status endpoint business/response in `backend/src/routes/speeches.ts`
  - Input/Return: n/a; Return: `{ id, status, lastStageTimestamps, updatedAt }`
  - Logic: select fields; return payload
  - Reference: Appendix C — GET /:id/status Response 200
  - Tests: Fields present and correct
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T035 [US1] Status endpoint integration tests in `backend/tests/integration/api/speeches.status.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: not found; forbidden; success
  - Reference: Appendix E — speeches.test.ts
  - Tests: Cover listed cases
  - Done when: All green
  - File: backend/tests/integration/api/speeches.status.test.ts

 - [X] T036 [US1] Audio URL endpoint validation/authorization in `backend/src/routes/speeches.ts`
  - Input/Return: `ttl`; Return: 400/404
  - Logic: validate `ttl<=3600`; own speech; audioMetadata exists
  - Reference: Appendix C — GET /:id/audio-url Implementation 1–5
  - Tests: 404 missing audio; unauthorized
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

 - [X] T037 [US1] Audio URL endpoint business/response in `backend/src/routes/speeches.ts`
  - Input/Return: n/a; Return: `{ url, expiresIn }`
  - Logic: call generateSasUrl; return TTL
  - Reference: Appendix C — Response 200
  - Tests: URL contains SAS; expiresIn matches
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

 - [X] T038 [US1] Audio URL endpoint integration tests in `backend/tests/integration/api/speeches.audio-url.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: success; audio missing; unauthorized
  - Reference: Appendix E — speeches.test.ts
  - Tests: Cover listed cases
  - Done when: All green
  - File: backend/tests/integration/api/speeches.audio-url.test.ts

- [X] T039 [US1] Request validator middleware in `backend/src/middleware/validateRequest.ts`
  - Input/Return: validation result; Return: 400 payload
  - Logic: centralize validation error handling
  - Reference: Appendix C — validation rules
  - Tests: Returns 400 on invalid inputs
  - Done when: Middleware reusable across routes
  - File: backend/src/middleware/validateRequest.ts

- [X] T040 [P] [US1] Frontend speeches API client in `frontend/src/api/speeches.ts`
  - Input/Return: params; Return: responses
  - Logic: `getSpeeches`, `getSpeech`, `getSpeechStatus`, `getAudioUrl`, `upload`
  - Reference: Appendix C — endpoints; Appendix D — usage
  - Tests: Paths/payloads correct with mocks
  - Done when: Unit tests pass
  - File: frontend/src/api/speeches.ts

- [X] T041 [P] [US1] useAudioUpload hook in `frontend/src/hooks/useAudioUpload.ts`
  - Input/Return: `{ onProgress, onSuccess, onError }`; Return: `{ upload, uploading, progress, error }`
  - Logic: axios with onUploadProgress; error handling; callbacks
  - Reference: Appendix D — useAudioUpload
  - Tests: Progress callback; success/error paths
  - Done when: Unit tests pass
  - File: frontend/src/hooks/useAudioUpload.ts

- [X] T042 [P] [US1] usePolling hook in `frontend/src/hooks/usePolling.ts`
  - Input/Return: `{ queryFn, interval=10000, enabled, onUpdate }`; Return: `{ data, error, isPolling }`
  - Logic: initial call; setInterval; cleanup
  - Reference: Appendix D — usePolling
  - Tests: Immediate call; interval execution; disabled behavior
  - Done when: Unit tests pass
  - File: frontend/src/hooks/usePolling.ts

- [X] T043 [US1] Dashboard props/state/handlers in `frontend/src/pages/Dashboard.tsx`
  - Input/Return: n/a; Return: component behaviors
  - Logic: state for speeches, loading, error, searchQuery, statusFilter; handlers for search/filter/delete
  - Reference: Appendix D — Dashboard
  - Tests: State/handlers work
  - Done when: Unit tests pass
  - File: frontend/src/pages/Dashboard.tsx

- [X] T044 [US1] Dashboard effects/API in `frontend/src/pages/Dashboard.tsx`
  - Input/Return: n/a; Return: mounted data
  - Logic: fetch list on mount; loading/error handling
  - Reference: Appendix D — Effects
  - Tests: Fetch called; loading toggles
  - Done when: Unit tests pass
  - File: frontend/src/pages/Dashboard.tsx

- [X] T045 [US1] Dashboard layout/styling in `frontend/src/pages/Dashboard.tsx`
  - Input/Return: n/a; Return: page UI
  - Logic: Tailwind classes per spec; actions for Record/Upload
  - Reference: Appendix D — Layout JSX
  - Tests: Snapshot; key elements render
  - Done when: Unit tests pass
  - File: frontend/src/pages/Dashboard.tsx

- [X] T046 [US1] RecordingCard props/handlers in `frontend/src/components/RecordingCard.tsx`
  - Input/Return: `speech`, `onDelete`; Return: card behaviors
  - Logic: displays title/status; delete click stops propagation
  - Reference: Appendix D — RecordingCard
  - Tests: Invokes onDelete; shows fields
  - Done when: Unit tests pass
  - File: frontend/src/components/RecordingCard.tsx

- [X] T047 [US1] RecordingCard layout/styling in `frontend/src/components/RecordingCard.tsx`
  - Input/Return: n/a; Return: card UI
  - Logic: Tailwind classes; conditional metrics chips
  - Reference: Appendix D — Layout JSX
  - Tests: Snapshot; metrics conditional
  - Done when: Unit tests pass
  - File: frontend/src/components/RecordingCard.tsx

- [X] T048 [US1] StatusBadge props/mapping in `frontend/src/components/StatusBadge.tsx`
  - Input/Return: `status: string`; Return: badge element
  - Logic: map status→color/icon; render text
  - Reference: Appendix D — StatusBadge mapping
  - Tests: Each status class/icon
  - Done when: Unit tests pass
  - File: frontend/src/components/StatusBadge.tsx

- [X] T049 [US1] StatusBadge unit tests in `frontend/src/__tests__/components/StatusBadge.test.tsx`
  - Input/Return: test cases; Return: green tests
  - Logic: render all statuses; assert classes/icons
  - Reference: Appendix E — StatusBadge tests
  - Tests: Cover listed cases
  - Done when: All green
  - File: frontend/src/__tests__/components/StatusBadge.test.tsx

---

## Phase 4: US2 Transcription & Metrics (T071–T100)

Story Goal: Generate transcript and analysis metrics.
Independent Test Criteria: Worker updates Speech.transcript and Speech.speechAnalysis; status advances.

- [X] T071 [P] [US2] AzureSTTService.transcribe() in `backend/src/services/azureSTTService.ts`
  - Input/Return: `audioUrl: string, opts: { language: string, enableWordLevelTimestamps: boolean, correlationId: string }`; Return: `{ text, language, confidence, words? }`
  - Logic: Call Azure STT; normalize fields
  - Reference: Appendix B — transcribeAudio step 5
  - Tests: Mock SDK; expected fields
  - Done when: Unit tests pass
  - File: backend/src/services/azureSTTService.ts

- [X] T072 [US2] SpeechProcessingService.processSpeech() in `backend/src/services/speechProcessingService.ts`
  - Input/Return: `speechId: string, correlationId: string`; Return: `Promise<void>`
  - Logic: orchestrate stages and status marks; notify; totalDuration; error handling
  - Reference: Appendix B — processSpeech 1–5
  - Tests: Status flow; error sets lastAttempt
  - Done when: Integration test with mocks passes
  - File: backend/src/services/speechProcessingService.ts

- [X] T073 [US2] SpeechProcessingService.transcribeAudio() in `backend/src/services/speechProcessingService.ts`
  - Input/Return: `speech: Speech, correlationId: string`; Return: `Transcript`
  - Logic: SAS URL; Azure STT; build transcript; wordCount
  - Reference: Appendix B — transcribeAudio 1–8
  - Tests: Low confidence log; wordCount correct
  - Done when: Unit tests pass
  - File: backend/src/services/speechProcessingService.ts

- [X] T074 [US2] SpeechProcessingService.calculateWordCount() in `backend/src/services/speechProcessingService.ts`
  - Input/Return: `text: string`; Return: `number`
  - Logic: split on /\s+/; filter empty; length
  - Reference: Appendix B — calculateWordCount 1–3
  - Tests: Spaces/newlines edge cases
  - Done when: Unit tests pass
  - File: backend/src/services/speechProcessingService.ts

- [X] T075 [US2] SpeechProcessingService.calculateSpeechAnalysis() in `backend/src/services/speechProcessingService.ts`
  - Input/Return: `speech: Speech, correlationId: string`; Return: `SpeechAnalysis`
  - Logic: speechRate; filler regex; pauseCount; averageConfidence
  - Reference: Appendix B — calculateSpeechAnalysis 1–16
  - Tests: Rate; filler count; pause calc
  - Done when: Unit tests pass
  - File: backend/src/services/speechProcessingService.ts

- [X] T076 [US2] Processing worker loop in `backend/src/workers/processingWorker.ts`
  - Input/Return: n/a; Return: worker process
  - Logic: claim→process→complete; fail handling
  - Reference: Appendix B — Queue+Processing; Appendix E — worker tests
  - Tests: FIFO; attempts increment; complete/failed transitions
  - Done when: Integration tests pass
  - File: backend/src/workers/processingWorker.ts

- [X] T077 [US2] Recovery job in `backend/src/jobs/recoveryJob.ts`
  - Input/Return: n/a; Return: job function
  - Logic: findStuckJobs; reset to pending; log
  - Reference: Appendix B — findStuck/reset; plan cron 5 min
  - Tests: Resets stale; not recent
  - Done when: Unit/integration tests pass
  - File: backend/src/jobs/recoveryJob.ts

- [X] T078 [US2] GET /api/speeches/:id authorization in `backend/src/routes/speeches.ts`
  - Input/Return: JWT; Return: 404/403
  - Logic: owner-only; not found handled
  - Reference: Appendix C — GET /:id Authorization
  - Tests: 404/403/200
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T079 [US2] GET /api/speeches/:id response formatting in `backend/src/routes/speeches.ts`
  - Input/Return: n/a; Return: full speech object
  - Logic: include embedded transcript/analysis; timestamps
  - Reference: Appendix C — GET /:id Response 200
  - Tests: Fields present
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T080 [P] [US2] MetricsGrid component in `frontend/src/components/MetricsGrid.tsx`
  - Input/Return: `speechAnalysis`; Return: grid UI
  - Logic: render metrics with colors/thresholds
  - Reference: Appendix D — MetricsGrid
  - Tests: Values and color thresholds
  - Done when: Unit tests pass
  - File: frontend/src/components/MetricsGrid.tsx

- [X] T081 [P] [US2] TranscriptView component in `frontend/src/components/TranscriptView.tsx`
  - Input/Return: `transcript`; Return: view UI
  - Logic: counts and text display
  - Reference: Appendix D — TranscriptView
  - Tests: Renders counts and text
  - Done when: Unit tests pass
  - File: frontend/src/components/TranscriptView.tsx

- [X] T082 [US2] RecordingDetail state/effects in `frontend/src/pages/RecordingDetail.tsx`
  - Input/Return: n/a; Return: page behavior
  - Logic: fetch speech; set loading/error; poll status; fetch feedback when ready
  - Reference: Appendix D — RecordingDetail
  - Tests: Polling; tab switching
  - Done when: Integration tests pass
  - File: frontend/src/pages/RecordingDetail.tsx

- [X] T083 [US2] RecordingDetail layout/styling in `frontend/src/pages/RecordingDetail.tsx`
  - Input/Return: n/a; Return: page UI
  - Logic: Tailwind layout; tabs and components
  - Reference: Appendix D — Layout JSX
  - Tests: Snapshot; sections render
  - Done when: Unit tests pass
  - File: frontend/src/pages/RecordingDetail.tsx

- [X] T084 [US2] AudioPlayer component in `frontend/src/components/AudioPlayer.tsx`
  - Input/Return: `speechId: string`; Return: player UI/state
  - Logic: fetch audioUrl; attach events; range control; format times
  - Reference: Appendix D — AudioPlayer
  - Tests: Play/pause; time update; duration display
  - Done when: Unit tests pass
  - File: frontend/src/components/AudioPlayer.tsx

---

## Phase 5: US3 AI Feedback (T101–T115)

Story Goal: Generate structured AI feedback and display.
Independent Test Criteria: Feedback document created; GET returns object; UI renders.

- [X] T101 [P] [US3] Feedback base model in `backend/src/models/Feedback.ts`
  - Input/Return: n/a; Return: `FeedbackModel`
  - Logic: base fields; discriminator key; indexes
  - Reference: Appendix A — Feedback Base
  - Tests: validations for ranges and array lengths
  - Done when: Unit tests pass
  - File: backend/src/models/Feedback.ts

- [X] T102 [P] [US3] AIFeedback discriminator in `backend/src/models/AIFeedback.ts`
  - Input/Return: n/a; Return: `AIFeedbackModel`
  - Logic: adds modelVersion; discriminator 'AI'
  - Reference: Appendix A — AIFeedback
  - Tests: modelVersion required
  - Done when: Unit tests pass
  - File: backend/src/models/AIFeedback.ts

- [X] T103 [P] [US3] AzureOpenAIService.chatCompletions() in `backend/src/services/azureOpenAIService.ts`
  - Input/Return: `{ systemPrompt, userPrompt, temperature?, maxTokens? }`; Return: `{ content, model }`
  - Logic: call Azure OpenAI; request JSON response
  - Reference: Appendix B — generateAIFeedback step 10
  - Tests: Mock returns content+model
  - Done when: Unit tests pass
  - File: backend/src/services/azureOpenAIService.ts

- [X] T104 [US3] SpeechProcessingService.generateAIFeedback() in `backend/src/services/speechProcessingService.ts`
  - Input/Return: `speech: Speech, correlationId: string`; Return: `AIFeedback`
  - Logic: validate prerequisites; build full system+user prompts (Appendix B); parse JSON; validate fields/ranges/lengths; persist AIFeedback; log
  - Reference: Appendix B — generateAIFeedback 1–18
  - Tests: valid JSON persists; invalid JSON throws; validation failures throw
  - Done when: Unit tests pass
  - File: backend/src/services/speechProcessingService.ts

- [X] T105 [US3] GET /api/speeches/:speechId/feedback authorization in `backend/src/routes/feedback.ts`
  - Input/Return: JWT; Return: 404
  - Logic: ensure speech exists and owned
  - Reference: Appendix C — GET feedback Implementation
  - Tests: 404 non-owner/not found
  - Done when: Integration tests pass
  - File: backend/src/routes/feedback.ts

- [X] T106 [US3] GET /api/speeches/:speechId/feedback logic/response in `backend/src/routes/feedback.ts`
  - Input/Return: speechId; Return: `{ feedback } | { feedback: null, message }`
  - Logic: find AI feedback; format payload
  - Reference: Appendix C — Response 200
  - Tests: present vs not ready
  - Done when: Integration tests pass
  - File: backend/src/routes/feedback.ts

- [X] T107 [P] [US3] Feedback API client in `frontend/src/api/feedback.ts`
  - Input/Return: `speechId`; Return: feedback payload
  - Logic: GET `/api/speeches/:speechId/feedback`
  - Reference: Appendix C — endpoint; Appendix D — RecordingDetail usage
  - Tests: path/payload correctness
  - Done when: Unit tests pass
  - File: frontend/src/api/feedback.ts

- [X] T108 [US3] FeedbackPanel props/layout in `frontend/src/components/FeedbackPanel.tsx`
  - Input/Return: `feedback`; Return: UI
  - Logic: render score cards, comments, strengths, improvements, recommendations
  - Reference: Appendix D — FeedbackPanel
  - Tests: renders all sections
  - Done when: Unit tests pass
  - File: frontend/src/components/FeedbackPanel.tsx

- [X] T109 [US3] FeedbackPanel unit tests in `frontend/src/__tests__/components/FeedbackPanel.test.tsx`
  - Input/Return: test cases; Return: green tests
  - Logic: scores and text render; lists mapped
  - Reference: Appendix E — Frontend tests
  - Tests: cover sections
  - Done when: All green
  - File: frontend/src/__tests__/components/FeedbackPanel.test.tsx

---

## Phase 6: US4 Manage (T116–T130)

Story Goal: Edit metadata and soft delete/restore recordings.
Independent Test Criteria: PATCH updates fields; DELETE soft/permanent; restore works; retry enqueues.

- [X] T116 [US4] PATCH /api/speeches/:id validation in `backend/src/routes/speeches.ts`
  - Input/Return: body; Return: 400 on invalid
  - Logic: title optional ≤200; description optional ≤1000
  - Reference: Appendix C — PATCH Validation
  - Tests: invalid lengths
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T117 [US4] PATCH /api/speeches/:id logic/response in `backend/src/routes/speeches.ts`
  - Input/Return: owner; Return: updated speech
  - Logic: verify owner; update fields; return object
  - Reference: Appendix C — Response 200
  - Tests: 403 non-owner; updates applied
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T118 [US4] DELETE soft in `backend/src/routes/speeches.ts`
  - Input/Return: `permanent=false`; Return: 200 message
  - Logic: isDeleted=true; deletedAt; retainedUntil = now + dataRetentionDays
  - Reference: Appendix C — Soft Delete 1–7
  - Tests: flags set; message
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T119 [US4] DELETE permanent in `backend/src/routes/speeches.ts`
  - Input/Return: `permanent=true`; Return: 200 message
  - Logic: transaction; delete job; delete blob; delete feedback; delete speech
  - Reference: Appendix C — Permanent Delete 1–7
  - Tests: cascade deletions
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T120 [US4] POST restore in `backend/src/routes/speeches.ts`
  - Input/Return: id; Return: restored speech
  - Logic: only if isDeleted and before retainedUntil; unset flags; update
  - Reference: Appendix C — Restore 1–9
  - Tests: 404 missing; 400 expired; 200 success
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T121 [US4] POST retry in `backend/src/routes/speeches.ts`
  - Input/Return: id; Return: 200 message
  - Logic: only if job failed or absent; reset status to uploaded; enqueue
  - Reference: Appendix C — Retry 1–11
  - Tests: prevents non-failed retry; enqueues
  - Done when: Integration tests pass
  - File: backend/src/routes/speeches.ts

- [X] T122 [US4] Dashboard actions delete/restore in `frontend/src/pages/Dashboard.tsx`
  - Input/Return: id; Return: list updates
  - Logic: confirmation; call API; refresh list
  - Reference: Appendix D — handlers
  - Tests: calls endpoints; state updates
  - Done when: Unit/integration tests pass
  - File: frontend/src/pages/Dashboard.tsx

---

## Phase 7: US5 User Management & Auth (T111–T115)

Goal: Real user authentication end-to-end.
Independent Test Criteria: Register/login issues tokens; refresh rotates; protected routes require auth; UI redirects appropriately.

- [X] T111 [US5] Frontend Login page in `frontend/src/pages/Login.tsx`
  - Input/Return: email/password; Return: redirects on success
  - Logic: calls /api/auth/login; stores tokens via AuthContext
  - Reference: Auth flows
  - Tests: manual validation
  - File: frontend/src/pages/Login.tsx

- [X] T112 [US5] Frontend Register page in `frontend/src/pages/Register.tsx`
  - Input/Return: email/password/confirm; Return: redirects on success
  - Logic: calls /api/auth/register; auto-login on success
  - Reference: Auth flows
  - Tests: manual validation
  - File: frontend/src/pages/Register.tsx

- [X] T113 [US5] AuthContext provider in `frontend/src/contexts/AuthContext.tsx`
  - Input/Return: context value; Return: token management
  - Logic: in-memory + persisted tokens; auto-refresh; logout
  - Reference: Auth flows
  - Tests: manual validation
  - File: frontend/src/contexts/AuthContext.tsx

- [X] T114 [US5] Protected routes in `frontend/src/components/ProtectedRoute.tsx`
  - Input/Return: children; Return: redirect unauthenticated
  - Logic: gate Dashboard and SpeechDetail
  - Reference: Routing
  - Tests: manual validation
  - File: frontend/src/components/ProtectedRoute.tsx

- [X] T115 [US5] Axios token/refresh interceptors in `frontend/src/api/client.ts`
  - Input/Return: requests; Return: auto-attached auth + refresh on 401
  - Logic: queue while refreshing; retry original request
  - Reference: Auth flows
  - Tests: manual validation
  - File: frontend/src/api/client.ts

---

## Phase 8: Testing (T131–T145)

Goal: Backend/worker/frontend tests with scripts.
Independent Test Criteria: All tests pass locally; CI runs tests.

- [X] T131 [P] Backend unit tests for QueueService in `backend/tests/unit/services/queueService.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: enqueue/claim/complete/fail/findStuck/reset
  - Reference: Appendix E — queueService.test.ts
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: backend/tests/unit/services/queueService.test.ts

- [X] T132 [P] Backend unit tests for SpeechProcessingService in `backend/tests/unit/services/speechProcessingService.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: processSpeech/transcribeAudio/calculateWordCount/calculateSpeechAnalysis/generateAIFeedback
  - Reference: Appendix E — speechProcessingService.test.ts
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: backend/tests/unit/services/speechProcessingService.test.ts

- [X] T133 [P] Backend unit tests for AzureStorageService in `backend/tests/unit/services/azureStorageService.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: uploadAudio/generateSasUrl/deleteAudio
  - Reference: Appendix E — azureStorageService.test.ts
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: backend/tests/unit/services/azureStorageService.test.ts

- [X] T134 [P] Backend integration tests for speeches in `backend/tests/integration/api/speeches.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: upload, get by id, status, audio-url, patch, delete, restore, retry, list
  - Reference: Appendix E — speeches.test.ts
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: backend/tests/integration/api/speeches.test.ts

- [ ] T135 [P] Worker integration tests in `backend/tests/integration/workers/processingWorker.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: FIFO claim; attempts increment; process success/fail; atomic claim
  - Reference: Appendix E — processingWorker.test.ts
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: backend/tests/integration/workers/processingWorker.test.ts

- [X] T136 [P] Frontend unit tests for hooks in `frontend/src/__tests__/hooks/*.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: usePolling/useAudioUpload
  - Reference: Appendix E — Frontend Unit Tests
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: frontend/src/__tests__/hooks/

- [ ] T137 [P] Frontend component tests in `frontend/src/__tests__/components/*.test.tsx`
  - Input/Return: test cases; Return: green tests
  - Logic: StatusBadge/RecordingCard/MetricsGrid/FeedbackPanel
  - Reference: Appendix E — Frontend Component Tests
  - Tests: align with Appendix E cases
  - Done when: All green
  - File: frontend/src/__tests__/components/

- [X] T138 Wire test scripts in `backend/package.json`, `frontend/package.json`
  - Input/Return: n/a; Return: runnable scripts
  - Logic: add `test`, `test:watch`, `coverage`
  - Reference: Appendix E — Testing
  - Tests: scripts run
  - Done when: CI-ready
  - File: backend/package.json, frontend/package.json

- [X] T139 CI test workflow in `.github/workflows/tests.yml`
  - Input/Return: n/a; Return: CI pipeline
  - Logic: setup Node; install; run tests; cache
  - Reference: Appendix E — Testing
  - Tests: pipeline passes on push/PR
  - Done when: CI green
  - File: .github/workflows/tests.yml

---

## Phase 8: Polish (T146–T155)

Goal: Observability, security, performance, UX polish.
Independent Test Criteria: Logs consistent; SAS TTL enforced; UI components ready.

- [X] T146 [P] Enforce SAS TTL max in `backend/src/services/azureStorageService.ts`
  - Input/Return: `ttlSeconds`; Return: clamped value
  - Logic: cap at 3600; warn if exceeded
  - Reference: Appendix C — audio-url; Plan — Security
  - Tests: ttl clamped; warning logged
  - Done when: Unit tests pass
  - File: backend/src/services/azureStorageService.ts

- [X] T147 [P] Add structured logging across routes/services in `backend/src/utils/logger.ts`
  - Input/Return: log fields; Return: consistent output
  - Logic: add correlationId, userId, speechId in context
  - Reference: Plan — Observability
  - Tests: logs include fields
  - Done when: Key paths instrumented
  - File: backend/src/utils/logger.ts

- [X] T148 EmptyState component in `frontend/src/components/EmptyState.tsx`
  - Input/Return: props; Return: UI
  - Logic: show helpful empty messaging
  - Reference: Appendix D — components
  - Tests: Renders properly
  - Done when: Used in Dashboard
  - File: frontend/src/components/EmptyState.tsx

- [X] T149 Loading component in `frontend/src/components/Loading.tsx`
  - Input/Return: props; Return: spinner UI
  - Logic: show loading indicator
  - Reference: Appendix D — components
  - Tests: Renders properly
  - Done when: Used in pages
  - File: frontend/src/components/Loading.tsx

- [X] T150 ErrorMessage component in `frontend/src/components/ErrorMessage.tsx`
  - Input/Return: `message`; Return: alert UI
  - Logic: show error banner
  - Reference: Appendix D — components
  - Tests: Renders properly
  - Done when: Used in pages
  - File: frontend/src/components/ErrorMessage.tsx

- [X] T151 [P] Backend Dockerfile in `backend/Dockerfile`
  - Input/Return: n/a; Return: optimized image
  - Logic: Node 20 alpine multi-stage; install-only vs runtime
  - Reference: Plan — Docker
  - Tests: Build succeeds; container runs
  - Done when: Image size reasonable
  - File: backend/Dockerfile

- [X] T152 [P] Frontend Dockerfile in `frontend/Dockerfile`
  - Input/Return: n/a; Return: optimized image
  - Logic: build stage; nginx serve
  - Reference: Plan — Docker
  - Tests: Build succeeds; container serves
  - Done when: Image size reasonable
  - File: frontend/Dockerfile

- [ ] T153 UI polish across pages/components in `frontend/src/pages/*` and `frontend/src/components/*`
  - Input/Return: n/a; Return: improved UX
  - Logic: spacing, colors, accessibility tweaks
  - Reference: Appendix D — layouts
  - Tests: Snapshots updated; accessibility checks
  - Done when: UX refined
  - File: frontend/src/

- [X] T154 Security hardening: validate TTL and ownership checks in `backend/src/routes/*`
  - Input/Return: requests; Return: safer endpoints
  - Logic: enforce ownership consistently; clamp TTL
  - Reference: Appendix C — endpoints
  - Tests: unauthorized/invalid blocked
  - Done when: Integration tests pass
  - File: backend/src/routes/

- [ ] T155 Final lint/format pass `backend/`, `frontend/`
  - Input/Return: n/a; Return: clean codebase
  - Logic: run lint/format; fix any issues
  - Reference: DevOps
  - Tests: lint passes
  - Done when: Clean and consistent
  - File: backend/, frontend/

---

## Phase 9: Quality Gates & Critical Fixes (T156–T180)

Goal: Apply CI gates, health/readiness endpoints, normalize audio-url response, centralize constants, notification service, performance instrumentation, a11y tests, and recording flow.
Independent Test Criteria: CI fails on lint/format/coverage violations; health/ready endpoints respond correctly; audio-url fields consistent; constants used across code; notifications stubbed; timing logs present; a11y tests pass; recording modal works.

- [X] T156 [P] CI workflow with format/lint/coverage gates in `.github/workflows/tests.yml`
  - Input/Return: n/a; Return: CI pipeline enforcing gates
  - Logic: add jobs for backend/frontend; run `format:check`, `lint`, `test:coverage`
  - Reference: Constitution I/II; Analysis C1, C2
  - Tests: CI fails on violations
  - Done when: Pipeline runs on PR/push
  - File: .github/workflows/tests.yml

- [X] T157 [P] Backend package scripts for gates in `backend/package.json`
  - Input/Return: n/a; Return: scripts `format:check`, `format:fix`, `lint`, `test:coverage`
  - Logic: add Prettier/ESLint and Jest coverage
  - Reference: Constitution I/II
  - Tests: scripts run locally
  - Done when: CI uses scripts
  - File: backend/package.json

- [X] T158 [P] Frontend package scripts for gates in `frontend/package.json`
  - Input/Return: n/a; Return: scripts `format:check`, `format:fix`, `lint`, `test:coverage`
  - Logic: add Prettier/ESLint and Vitest coverage
  - Reference: Constitution I/II
  - Tests: scripts run locally
  - Done when: CI uses scripts
  - File: frontend/package.json

- [X] T159 Backend Jest coverage thresholds in `backend/jest.config.js`
  - Input/Return: n/a; Return: enforced ≥80% coverage
  - Logic: add `coverageThreshold` for critical paths
  - Reference: Constitution II
  - Tests: below threshold fails
  - Done when: CI fails under 80%
  - File: backend/jest.config.js

- [X] T160 Frontend Vitest coverage config in `frontend/vitest.config.ts`
  - Input/Return: n/a; Return: enforced ≥80% coverage
  - Logic: enable coverage and thresholds
  - Reference: Constitution II
  - Tests: below threshold fails
  - Done when: CI fails under 80%
  - File: frontend/vitest.config.ts

- [X] T161 Health/Ready endpoints in `backend/src/routes/health.ts`
  - Input/Return: n/a; Return: `/health` 200, `/ready` 200/503
  - Logic: DB and adapter readiness checks
  - Reference: Constitution VII
  - Tests: integration tests for both endpoints
  - Done when: endpoints mounted and tested
  - File: backend/src/routes/health.ts

- [X] T162 Mount health routes in `backend/src/app.ts`
  - Input/Return: n/a; Return: routes available
  - Logic: mount early; add JSON responses
  - Reference: Constitution VII
  - Tests: health returns 200
  - Done when: app serves endpoints
  - File: backend/src/app.ts

- [X] T163 Health endpoint tests in `backend/tests/integration/api/health.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: `/health` 200; `/ready` 200 when DB ok; `/ready` 503 on failure
  - Reference: Constitution VII
  - Tests: integration pass
  - Done when: CI green
  - File: backend/tests/integration/api/health.test.ts

- [X] T164 Central constants in `backend/src/config/constants.ts`
  - Input/Return: n/a; Return: roles, statuses, limits
  - Logic: export ROLES, SPEECH_STATUSES, size/duration/TTL constants
  - Reference: Constitution I
  - Tests: constants imported across modules
  - Done when: hardcoded strings replaced
  - File: backend/src/config/constants.ts

- [X] T165 Normalize audio-url response in `backend/src/routes/speeches.ts`
  - Input/Return: n/a; Return: `{ url, expiresAt, ttlSeconds }`
  - Logic: compute `expiresAt` and use `ttlSeconds`
  - Reference: Spec FR-157–FR-161
  - Tests: integration expects fields
  - Done when: tests updated and pass
  - File: backend/src/routes/speeches.ts

- [X] T166 Frontend client update for audio-url in `frontend/src/api/speeches.ts`
  - Input/Return: n/a; Return: types/usage updated
  - Logic: expect `{ url, expiresAt, ttlSeconds }`
  - Reference: Spec FR-158
  - Tests: unit adjusts
  - Done when: client compiles/tests pass
  - File: frontend/src/api/speeches.ts

- [X] T167 Notification service stub in `backend/src/services/notificationService.ts`
  - Input/Return: `notifyFeedbackReady(userId, speechId, correlationId)`; Return: `Promise<void>`
  - Logic: log-only stub; optional email adapter via env
  - Reference: Spec Notifications; Constitution V
  - Tests: unit tests mock email path
  - Done when: called in pipeline
  - File: backend/src/services/notificationService.ts

- [X] T168 Wire notifications in pipeline `backend/src/services/speechProcessingService.ts`
  - Input/Return: n/a; Return: notify on `feedback_ready`
  - Logic: call service after status mark
  - Reference: Appendix B processSpeech
  - Tests: integration mocks notify
  - Done when: tests pass
  - File: backend/src/services/speechProcessingService.ts

- [X] T169 Performance timing logs in `backend/src/services/speechProcessingService.ts`
  - Input/Return: n/a; Return: structured timing fields
  - Logic: log per-stage durations and total
  - Reference: Success Criteria SC-006–SC-010
  - Tests: asserts logs invoked with fields (mock logger)
  - Done when: tests pass
  - File: backend/src/services/speechProcessingService.ts

- [ ] T170 CorrelationId propagation tests in `backend/tests/integration/api/logging.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: request emits logs with correlationId across route→service
  - Reference: Observability
  - Tests: logger called with correlationId
  - Done when: integration pass
  - File: backend/tests/integration/api/logging.test.ts

- [ ] T171 Frontend a11y tests for Dashboard in `frontend/src/__tests__/pages/Dashboard.a11y.test.tsx`
  - Input/Return: test cases; Return: no critical violations
  - Logic: render page; run axe; assert roles
  - Reference: Constitution III
  - Tests: pass
  - Done when: CI green
  - File: frontend/src/__tests__/pages/Dashboard.a11y.test.tsx

- [ ] T172 Frontend a11y tests for RecordingDetail in `frontend/src/__tests__/pages/RecordingDetail.a11y.test.tsx`
  - Input/Return: test cases; Return: no critical violations
  - Logic: render page; run axe; assert roles
  - Reference: Constitution III
  - Tests: pass
  - Done when: CI green
  - File: frontend/src/__tests__/pages/RecordingDetail.a11y.test.tsx

- [X] T173 Implement `RecordingModal` in `frontend/src/components/RecordingModal.tsx`
  - Input/Return: props; Return: modal UI and recording controls
  - Logic: integrate `useRecorder`; produce webm; upload via API
  - Reference: Appendix D — RecordingModal; US1
  - Tests: component unit tests
  - Done when: modal operates end-to-end
  - File: frontend/src/components/RecordingModal.tsx

- [X] T174 Enhance `useRecorder` support/fallback in `frontend/src/hooks/useRecorder.ts`
  - Input/Return: options; Return: recording control API
  - Logic: detect MediaRecorder; graceful fallback to Upload
  - Reference: Appendix D — useRecorder; Edge cases
  - Tests: hook tests cover start/pause/stop
  - Done when: tests pass
  - File: frontend/src/hooks/useRecorder.ts

- [X] T175 Dashboard integrates RecordingModal in `frontend/src/pages/Dashboard.tsx`
  - Input/Return: n/a; Return: Record button opens modal
  - Logic: wire modal open/close; upload after stop
  - Reference: Appendix D — Dashboard
  - Tests: opens modal; triggers upload
  - Done when: integration works
  - File: frontend/src/pages/Dashboard.tsx

- [X] T176 Audio URL endpoint tests updated in `backend/tests/integration/api/speeches.audio-url.test.ts`
  - Input/Return: test cases; Return: green tests
  - Logic: expect `{ url, expiresAt, ttlSeconds }`
  - Reference: FR-158–FR-161
  - Tests: fields and TTL correctness
  - Done when: all green
  - File: backend/tests/integration/api/speeches.audio-url.test.ts

- [X] T177 ESLint import boundary rules in `backend/.eslintrc.json`
  - Input/Return: n/a; Return: rule prevents provider SDK outside adapters
  - Logic: `no-restricted-imports` for `@azure/*` and OpenAI SDK
  - Reference: Constitution V
  - Tests: lint fails on violations
  - Done when: rule active
  - File: backend/.eslintrc.json

- [X] T178 Recovery scheduling config in `backend/src/server.ts`
  - Input/Return: n/a; Return: scheduled recovery every 5m (configurable)
  - Logic: `setInterval`; env `RECOVERY_INTERVAL_MS`
  - Reference: FR-165
  - Tests: unit calling recovery; env overrides
  - Done when: scheduling active
  - File: backend/src/server.ts

- [X] T179 Add `RECOVERY_INTERVAL_MS` to env example in `backend/.env.example`
  - Input/Return: n/a; Return: env documented
  - Logic: default 300000
  - Reference: FR-165
  - Tests: loads via env loader
  - Done when: present in file
  - File: backend/.env.example

 - [X] T180 Update list endpoint tests for transcript exclusion in `backend/tests/integration/api/speeches.test.ts`
  ---

  ## Phase 9b: Format Restriction (T181–T182)

  Goal: Enforce single audio format (WAV) across backend and frontend to reduce pipeline variability.
  Independent Test Criteria: Upload accepts WAV; rejects non-WAV with clear error; frontend validation prevents non-WAV selection.

  - [X] T181 Backend WAV-only enforcement in `backend/src/routes/speeches.ts`
    - Logic: MIME whitelist narrowed to WAV; error message instructs conversion
    - Tests: Integration upload tests updated to WAV, invalid type returns new message
    - Done when: Tests pass with WAV and reject others
    - File: backend/src/routes/speeches.ts

  - [X] T182 Frontend WAV validation in `frontend/src/components/UploadModal.tsx`, `frontend/src/hooks/useAudioUpload.ts`
    - Logic: accept attribute restricted; hook rejects non-WAV prior to API call
    - Tests: Hook test updated; added rejection test for non-WAV
    - Done when: Tests pass and UI shows guidance
    - File: frontend/src/components/UploadModal.tsx, frontend/src/hooks/useAudioUpload.ts
  - Input/Return: test cases; Return: green tests
  - Logic: ensure list excludes `transcript.text`
  - Reference: Appendix C — GET list
  - Tests: exclusion asserted
  - Done when: green
  - File: backend/tests/integration/api/speeches.test.ts
