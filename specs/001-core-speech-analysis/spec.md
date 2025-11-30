# Feature Specification: Core Speech Analysis (UC-1 + UC-2)

**Feature Branch**: `[001-core-speech-analysis]`  
**Created**: 2025-11-29  
**Status**: Draft  
**Input**: User description provided in request

## Clarifications

### Session 2025-11-29

- Q: Data deletion and retention behavior → A: User-configurable soft delete retention (default 30 days) with optional "Permanently delete now" bypass.
- Q: Status enum consistency → A: Include "analyzing" and "generating_feedback" and standardize to "transcribing" (not "transcripting").
- Q: Recording duration policy parity → A: Recording limit user-configurable 7–30 minutes (default 15m); upload cap remains 30m.
- Q: Secure audio delivery method → A: Short‑lived signed URLs (e.g., Azure Blob SAS) with ≤10‑minute TTL.
- Q: Processing orchestration model → A: Short async fire‑and‑forget with queue workers; cron auto‑retries stuck/failed jobs.

## User Scenarios & Testing *(mandatory)*

This specification covers the complete core user journey:

1. UC-1: Record & Process Speech – User records or uploads audio, system processes it through AI pipeline (transcription → analysis → feedback generation)
2. UC-2: View Speech Feedback – User views AI-generated feedback with detailed metrics, transcript, and actionable suggestions

Business value: These two use cases together form the MVP. UC-1 captures input, UC-2 delivers output. They are tightly coupled but independently testable.

Dependencies: UC-3 (Set Goals), UC-4 (Track Progress), UC-5 (Evaluator Feedback) build upon this foundation but are not required for core functionality.

---

#### User Story 1 - Browser Microphone Recording (Priority: P1) 🎯 MVP

As a public speaker I want to record my speech directly in the browser using my microphone so that I can quickly capture practice sessions without external tools and receive AI feedback on my delivery.

Why this priority: Core value proposition - immediate, frictionless capture without leaving the platform.

Independent Test: Record 30 seconds, stop, preview, title, save, see "Processing" on dashboard.

Acceptance Scenarios:
1. Given authenticated speaker on dashboard, when clicking "Record New Speech", then browser prompts for microphone permission.
2. Given permission granted, when clicking "Start Recording", then timer, recording indicator, and Stop button appear.
3. Given recording in progress, when speaking, then timer increments and indicator active.
4. Given approaching the configured limit, then a warning shows 15 seconds before the configured max (default 15:00): "Recording will stop in 15 seconds".
5. Given the configured max duration is reached (default 15:00), then recording stops and preview appears.
6. Given preview, when stop recording, then preview shows playback, title default, description, Save and Discard buttons.
7. Given preview, when play, then audio plays with progress.
8. Given preview, when editing title/description and saving, then upload progress shows percentage, size, and Cancel.
9. Given upload completes, then toast success and redirect to dashboard.
10. Given redirected dashboard, then new recording shows Processing badge, timestamp, duration, actions.
11. Given recording active, when attempting to navigate away, then confirmation prompt appears.
12. Given unsaved preview, when navigating away, then confirmation prompt appears.
13. Given upload in progress, when navigating away, then confirmation prompt appears.

Edge Cases:
- Microphone permission denied: actionable error + link to Upload alternative.
- Browser lacks MediaRecorder: warning banner + hide Record, show Upload alternative.
- Recording <10s: error: minimum 10s.
- Network drop during upload: auto-retry once after 5s; on failure show retry option.

---

#### User Story 2 - Upload Pre-Recorded Audio File (Priority: P1) 🎯 MVP

As a public speaker I want to upload an existing audio file so that I can analyze speeches recorded elsewhere.

Why this priority: Essential flexibility; equally important as browser recording.

Independent Test: Upload MP3, preview metadata, edit title, upload, see Processing on dashboard.

Acceptance Scenarios:
1. Given dashboard, when clicking "Upload Recording", then drag-drop zone shown with guidance and supported formats.
2. Given upload page, when clicking zone, then file picker opens.
3. Given selecting valid audio, then preview shows metadata, title, description, actions.
4. Given dragging valid audio, then drop zone highlights.
5. Given drop, then preview shows metadata.
6. Given preview, when edit title/description and upload, then progress shows percentage, sizes, speed, cancel.
7. Given 45% progress, when cancel upload, then upload stops, toast "Upload canceled", return to upload page.
8. Given 100%, show success toast and redirect to dashboard.
9. Given dashboard, then new item shows with Processing badge and duration.

Edge Cases:
- Unsupported format: error specifying supported formats.
- File >100MB: error with size guidance.
- Duration <10s or >30m: specific errors.
- Corrupted file: error, choose another.
- Network drop: auto-retry once; on failure show retry.

---

#### User Story 3 - View Processing Status (Priority: P1) 🎯 MVP

As a public speaker I want to see real-time status updates so I know when feedback will be available.

Independent Test: Status transitions visible without refresh via polling.

Acceptance Scenarios:
1. Processing badge with spinner.
2. Transition to Transcribing… with animation.
3. Transition to Analyzing…
4. Transition to Generating Feedback…
5. When Ready, green check badge, enable View Feedback, toast, navbar badge.
6. Refresh preserves status.
7. Multiple recordings update independently.

Edge Cases: Transcription/Analysis failures with retry and actionable statuses; Feedback delayed with auto-retry; Processing Error with support option.

---

#### User Story 4 - Receive Notifications When Feedback Ready (Priority: P2)

In-app toast and optional email when feedback becomes ready; notification bell with unread count; dropdown with recent notifications and navigation.

Edge Cases: Email failures retry; no email on file → in-app only; notification service unavailable → queued, status still shows Ready.

---

### Edge Cases (UC-1 General)

- No microphone detected → guidance + link to Upload.
- Storage quota exceeded → message to delete or upgrade (future tiers).
- Concurrent uploads → queue or separate progress bars; MVP: sequential with notice.
- Server storage full → user-friendly error, retry later.
- STT unavailable → save audio, show Transcription pending, backoff retries, manual retry option.
- Analysis fails → transcript available, retries, manual retry.
- Feedback fails → analysis available, retries, delayed message.
- User deletes during processing → cancel and purge all associated data, no notifications.

---

#### User Story 5 - View AI Feedback Summary (Priority: P1) 🎯 MVP

Feedback page with title, metadata, overall score, AI comments, strengths, improvements, actionable recommendations, read-more expansion, skeleton loading.

Edge Cases: Not yet generated → message and refresh; permanent failure → support guidance; short recordings note.

---

#### User Story 6 - View Detailed Metric Breakdown (Priority: P1) 🎯 MVP

Metric cards for Pacing, Tone, Clarity, Filler Words with scores/counts, indicators, and insights; responsive layout; tooltips.

Edge Cases: Partial metrics show Calculating…; outliers capped with explanatory note.

---

#### User Story 7 - View Full Transcript (Priority: P2)

Transcript tab with word count, language, timestamps, highlighted filler words, pause markers, search with match navigation, time-jump integration, copy transcript, scroll indicator.

Edge Cases: Low confidence warning; multiple speakers note; non-English note.

---

### Edge Cases (UC-2 General)

- View Feedback disabled until Ready with tooltip.
- Corrupted/incomplete feedback → refresh/report options.
- No recordings yet → empty state with CTA.
- All processing → explanatory message and statuses.

---

## Data Model

### Entity: Speech
Purpose: Represents a recorded/uploaded speech and its processing lifecycle.

Attributes:
- id (UUID), userId, title (<=200), description (<=1000), recordDate, status enum: staging|uploaded|transcribing|analyzing|generating_feedback|feedback_ready|archived (default staging), audioMetadataId, transcriptId?, speechAnalysisId?, createdAt, updatedAt, isDeleted (Boolean, default false), deletedAt (DateTime, nullable), retainedUntil (DateTime, nullable)

Relationships: has-one AudioMetadata/Transcript/SpeechAnalysis; has-many Feedback; belongs-to User. Cascade delete composites.

Methods: markStaging/Uploaded/Transcribing/Analyzed/FeedbackReady/Archived.

### Entity: AudioMetadata
Attributes: id, speechId, filePath, format enum (MP3|WAV|M4A|OGG), fileSize, duration, sampleRate?, uploadedAt. Constraints: size<=100MB; 10s<=duration<=1800s.

### Entity: Transcript
Attributes: id, speechId, text, wordCount, language, confidence?, generatedAt. Method: calculateWordCount().

### Entity: SpeechAnalysis
Attributes: id, speechId, pacingScore, toneScore, clarityScore (0–10), fillerWordCount>=0, speechRate>0, pauseCount?, analysisDate.

### Entity: Feedback (abstract) and AIFeedback
Feedback: id, speechId, comments (>=10 chars), overallScore (0–10), createdDate. AIFeedback adds modelVersion, sentimentScore (-1..1)?, languageComplexity (0–10)?.

### Entity: User and UserRole
User: userId, name, email unique, passwordHash, roles[], emailNotificationsEnabled, dataRetentionDays? (Integer, default 30), recordingMaxMinutes? (Integer, default 15, allowed range 7–30), createdAt, lastLoginAt?. Methods: addRole/removeRole/hasRole. UserRole: id, roleName, description. Predefined roles: Speaker, Evaluator, Admin.

Relationships Summary:

```
User (1) ─ owns ─▶ (many) Speech
                     ├─ has-one ─▶ AudioMetadata
                     ├─ has-one ─▶ Transcript
                     ├─ has-one ─▶ SpeechAnalysis
                     └─ has-many ─▶ Feedback (AIFeedback | EvaluatorFeedback)

User (many) ─ assigned-to ─▶ (many) UserRole
```

Future Entities (deferred): Goal, GoalDefinition, ProgressSnapshot, ProgressSummary, EvaluatorFeedback.

---

## API Specification

### Authentication
JWT required for all endpoints. 401 for unauthenticated, 403 for insufficient role. Standard Authorization header.

### UC-1 Endpoints

POST /api/recordings/upload – multipart form to upload audio and start processing.
GET /api/recordings – list user’s recordings with filters/pagination.
GET /api/recordings/:speechId/status – poll processing status.
DELETE /api/recordings/:speechId – delete a recording. Default is soft delete (cancels processing, hides from UI, schedules purge at retainedUntil). Optional permanent mode immediately purges audio and derivatives.

POST /api/recordings/:speechId/restore – restore a softly deleted recording within the retention window.

### UC-2 Endpoints

GET /api/recordings/:speechId/feedback – fetch AI and evaluator feedback (when available).
GET /api/recordings/:speechId/transcript – fetch transcript with annotations.
GET /api/recordings/:speechId – fetch detailed info for a single recording.

GET /api/recordings/:speechId/audio-url – generate a short‑lived signed URL for secure audio playback/download.

Response (200 OK):
```json
{
    "speechId": "sp_abc123",
    "url": "https://storage.azure.com/...sig=...&se=2025-01-15T14:40:00Z",
    "expiresAt": "2025-01-15T14:40:00.000Z",
    "ttlSeconds": 600
}
```

### Health & Readiness Endpoints

These endpoints are required by the OrateIQ Constitution (Section VII) and MUST be implemented and exposed at all times.

GET /health
- Purpose: Liveness probe indicating the API process is up.
- Auth: None.
- Response: 200 OK
```json
{
    "status": "ok",
    "time": "2025-01-15T14:40:00.000Z"
}
```

GET /ready
- Purpose: Readiness probe indicating core dependencies are ready.
- Auth: None.
- Response:
    - 200 OK when all checks pass
    - 503 Service Unavailable when any mandatory check fails
- Mandatory checks:
    - Database connectivity ping succeeds
    - Required environment variables present (e.g., `MONGODB_URI`, `JWT_SECRET`)
- Optional checks (enabled when `READINESS_CHECK_STRICT=true`):
    - Transcription adapter configuration present
    - Storage adapter configuration present
- Example 200 OK payload:
```json
{
    "ready": true,
    "checks": {
        "db": true,
        "adapters": {
            "storage": true,
            "transcription": true
        }
    }
}
```
- Example 503 payload:
```json
{
    "ready": false,
    "checks": {
        "db": false,
        "adapters": {
            "storage": true,
            "transcription": false
        }
    },
    "message": "Database not reachable"
}
```
- Logging: Both endpoints MUST include `correlationId` in structured logs.

### External Service Integrations (Adapters)
- Speech-to-Text (Azure Cognitive Services): transcript, confidence, language; backoff retries.
- Speech Analysis (custom/Azure AI): computes metrics; retries.
- Feedback Generation (Azure OpenAI): structured feedback; retries and queue fallback.
- Notification Service (e.g., SendGrid): in-app + email with retry.

---

- CI MUST enforce formatting (Prettier), linting (ESLint), and test coverage thresholds.
- Coverage threshold: backend critical modules and frontend ≥ 80% lines/functions.
- Workflows MUST run on `push` and `pull_request` to the default and feature branches.
- Gates MUST block merge on violations.
## Requirements *(mandatory)*

### Functional Requirements

Authentication & Authorization
- FR-001 through FR-006 as specified: JWT required, Speaker role gates, ownership checks, proper 401/403.

Browser Recording (US1)
- FR-007: System MUST support browser-based audio recording using device microphone.
- FR-008: System MUST request microphone permission before accessing audio input.
- FR-009: System MUST display real-time recording status with timer in MM:SS format.
- FR-010: System MUST display recording indicator (animated red icon/button).
- FR-011: System SHOULD display real-time waveform visualization during recording (P2 - nice-to-have).
- FR-012: System MUST enforce a user-configurable maximum recording duration within 7–30 minutes; default is 15 minutes if not configured.
- FR-013: System MUST warn user 15 seconds before the configured maximum duration is reached.
- FR-014: System MUST automatically stop recording when the configured maximum duration is reached.
- FR-015: System MUST provide Stop button to manually end recording before maximum duration.

File Upload (US2)
- FR-016 through FR-024: drag-drop + picker, one file, formats MP3/WAV/M4A/OGG, size<=100MB, duration 10s–30m, metadata extraction, visual highlights.

Preview & Metadata (US1, US2)
- FR-025 through FR-032: preview with playback, title default and validation, optional description, primary/secondary actions.

Upload & Progress (US1, US2)
- FR-033 through FR-037: progress bar, cancel, auto-retry once, smooth updates, retry UI on failure.

Processing Pipeline (US1, US2)
- FR-038 through FR-045: secure storage, entity creation, sequential pipeline stages, persisted results, status updates including generating_feedback.

Status Tracking (US3)
- FR-046 through FR-052: dashboard badges, 10s polling, smooth transitions, persistence, manual retry, color-coded states.

Service Failure Handling
- FR-053 through FR-058: retries/backoff, preserve partial progress, manual retry, structured error logging with correlation ID.

Processing Orchestration
- FR-162: Upload completion MUST enqueue a processing job (speechId, correlationId, userId, timestamps) and return 201 immediately; API request MUST NOT block on transcription/analysis.
- FR-163: Background workers MUST process jobs idempotently (based on speechId + version), updating status transitions (uploaded → transcribing → analyzing → generating_feedback → feedback_ready) and emitting timing logs per stage.
- FR-164: Queue visibility timeout/backoff MUST prevent duplicate concurrent processing; if duplicates occur, downstream adapters MUST remain idempotent.
- FR-165: A scheduled cron/backfill job MUST run periodically (e.g., every 5 minutes) to detect stuck jobs (no progress >15 minutes) and re-enqueue up to a max attempt threshold (default 3), with dead-letter handling afterward.
- FR-166: Status endpoint MUST include lastStageTimestamps and lastAttempt info to reflect queue/worker progress; UI polls remain at 10s interval.

Notifications (US4)
- FR-059 through FR-067: in-app and optional email, badge counts, dropdown interactions, retry email, non-blocking delivery.

Navigation & Confirmation
- FR-068 through FR-072: leave-page confirmations and redirect timing.

Mobile Support
- FR-073 through FR-076: modern mobile browser support, responsive layout, touch targets, full functionality.

View Feedback (US5)
- FR-077 through FR-085: summary view with overall score, comments, lists, expand/collapse, skeleton loading.

View Metrics (US6)
- FR-086 through FR-090: 2x2 grid/stacked, color-coded scoring, indicators, tooltips, responsive.

View Transcript (US7)
- FR-091 through FR-102: annotations (filler highlights, pauses), search, copy, smooth navigation, long content aids.

UI/UX Standards
- FR-103 through FR-112: Tailwind usage, color system, smooth animations, skeletons, accessibility and ARIA, contrast, focus indicators.

Logging & Observability
- FR-113 through FR-122: structured JSON logs, correlation IDs, lifecycle tracing, exclude sensitive content.

Deployment Strategy
- FR-123 through FR-151: containers, `docker compose up`, environment isolation, scaling, backups & DR, CI/CD gating, monitoring & alerting, log retention.

Data Deletion & Retention
- FR-152: DELETE /api/recordings/:speechId MUST perform a soft delete by default: set `isDeleted=true`, `deletedAt=now`, compute `retainedUntil=deletedAt + retentionDays` (user preference or default 30 days), cancel in-flight processing, and hide recording from standard lists.
- FR-153: Users MUST be able to configure `dataRetentionDays` (allowed range: 7–90, default 30). If unset, platform default applies.
- FR-154: API MUST support immediate permanent deletion via an explicit parameter `?permanent=true` (or JSON body flag) requiring a confirmed action; in this mode, system MUST irreversibly purge audio and all derivatives immediately.
- FR-155: System MUST provide a restore operation (POST /api/recordings/:speechId/restore) during the retention window to fully reinstate a softly deleted recording.
- FR-156: Audit logs MUST capture deletion mode (soft/permanent), initiator, timestamps, and `retainedUntil` values.

Secure Audio Delivery
- FR-157: Audio playback/download MUST use short‑lived signed URLs generated on demand (e.g., Azure Blob SAS) with default TTL ≤ 10 minutes (configurable 5–15 minutes).
- FR-158: Signed URL generation MUST enforce ownership/authorization, and responses MUST include `expiresAt` and `ttlSeconds` for clients.
- FR-159: Clients MUST treat signed URLs as confidential and MUST NOT cache; responses SHOULD set `Cache-Control: no-store`.
- FR-160: Public or obfuscated permanent URLs are NOT permitted for user audio.
- FR-161: URL generation and access events MUST be logged with correlation ID, userId, speechId, and expiry metadata.

---

## Success Criteria *(mandatory)*

User Experience
- SC-001 through SC-005: successful completion rates and subjective polish.

Performance
- SC-006 through SC-010: upload/feedback/page load/status latency targets.

Reliability
- SC-011 through SC-015: pipeline success rates, concurrent handling, throughput, automatic recovery, zero data loss.

Accessibility
- SC-016 through SC-019: keyboard, screen reader flows, contrast, keyboard-only completion.

Observability & Debugging
- SC-020 through SC-023: error logging, lifecycle tracing, bottleneck identification, audit reconstruction.

---

## Constitution Compliance Matrix

Document explicit alignment with OrateIQ Constitution (Sections I–XI).  Unchecked rows block approval.

| Constitution Section | Specification Evidence | Status |
|----------------------|------------------------|--------|
| **I. Code Quality** | Clear module responsibilities (controllers/services), robust error handling, structured logs | [x] |
| **II. Testing Standards** | Unit/integration scope, mocking strategy, 80% coverage emphasis | [x] |
| **III. UX Consistency** | Tailwind, mobile-first, accessibility, status/loading patterns, branding | [x] |
| **IV. RBAC & Privacy** | JWT+roles, ownership checks, audit logs, no sensitive logs | [x] |
| **V. AI & Processing** | Adapter interfaces, retries, graceful degradation, status visibility | [x] |
| **VI. Performance** | Upload≤30s, feedback≤5m, API<1s, render≤3s targets | [x] |
| **VII. Deployment** | Dockerized services, env isolation, CI/CD stages, monitoring | [x] |
| **VIII. Tech Constraints** | MERN + Azure via adapters, mature libs, logging constraints | [x] |
| **IX. Deferred & Non-Goals** | Explicitly excluded real-time/video/payment/social/etc. | [x] |
| **X. Governance** | New feature (MINOR), new schemas and endpoints, no breaks | [x] |
| **XI. Workflow Guidance** | Independent stories, MVP-first, granular tasks, parallel flags | [x] |

All sections compliant – specification approved for planning phase. ✅

---

## Visual Design Principles

Clean, modern, professional interface aligned with brand; color usage, typography, component styling, animations, accessibility, responsive design, and branding guidance as detailed in the user request are adopted here for consistent implementation.

---

## Notes for Plan Phase

Authentication strategy, polling vs real-time, waveform optionality, retry strategy, progress snapshots deferral, mobile browser notes, upload library/storage recommendations, adapter interfaces, correlation IDs, performance logging, audit compliance, error tracking, and future enhancements are captured for planning but are not requirements.
