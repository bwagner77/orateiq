<!--
Sync Impact Report
Version change: template → 1.0.0
Modified principles: Replaced placeholder template with Sections I–XI below
Added sections: I Code Quality; II Testing Standards; III User Experience Consistency; IV Role-Based Access & Privacy; V AI & Speech Processing Standards; VI Performance Requirements; VII Deployment Strategy; VIII Technology Choices & Constraints; IX Deferred & Non-Goals (Current Phase); X Governance; XI Development Workflow Guidance
Removed sections: Generic placeholder Section_2 and Section_3 blocks
Templates updated: plan-template.md ✅; spec-template.md ✅; tasks-template.md ✅; checklist-template.md ✅; agent-file-template.md ✅
Deferred TODOs: None
-->

# OrateIQ Project Constitution

This constitution defines the non‑negotiable standards, governance rules, and
decision-making framework for the OrateIQ platform: an AI-powered public
speaking improvement system delivering actionable feedback, privacy-respecting
data handling, and scalable architecture.

---

## I. Code Quality

Rationale: High-quality, predictable code reduces onboarding friction, lowers
defect rates in speech analysis flows, and ensures rapid iteration on AI
adapters without regressions.

Requirements:
- Naming conventions MUST be descriptive (e.g., `SpeechUploadService`, not `Svc1`).
- Functions/classes MUST follow Single Responsibility; refactor when a unit does more than one conceptual task (upload, parse, analyze separated).
- DRY: Duplicate logic for transcript parsing, metric aggregation, or role checks MUST be centralized.
- Formatting: Prettier (2-space indentation) MUST run in CI; no merge if formatting fails.
- Comments MUST explain "why" behind non-obvious decisions (e.g., retry loop around Azure speech API) and MUST NOT narrate obvious code.
- Public APIs (service interfaces, controllers) MUST have concise JSDoc/TSDoc (purpose + inputs + failure modes).
- Error handling MUST wrap critical paths: file upload, transcription request, AI feedback generation, evaluator submission, authorization gates.
- Shared constants (role identifiers, metric keys) MUST reside in a single source (`/backend/src/config/constants.ts` or equivalent).
- No hard-coded secrets; environment variables via `.env` with `.env.example` synced.
- Data access code MUST avoid implicit side effects (no hidden writes in read methods).
- Refactors touching shared modules MUST include regression unit tests.

Prohibited:
- Long functions (>75 lines) unless justified with a comment header.
- Console output without structured logging wrapper.
- Silent catch blocks.

---

## II. Testing Standards

Rationale: Speech analysis, scoring logic, and RBAC must be correct to build user trust and prevent privacy breaches.

Requirements:
- Unit tests MUST isolate business logic (e.g., filler word counting, pace calculation, goal progress aggregation) independent of external services.
- External dependencies (Azure Cognitive Services, Azure OpenAI, clock/time) MUST be mocked/stubbed.
- Integration tests MUST cover: upload → transcription orchestration; transcription → analysis → feedback; role-based access to recordings; evaluator feedback submission.
- Minimum coverage: ≥ 80% lines/functions for backend critical modules (upload controller, analysis pipeline, RBAC middleware, feedback formatter).
- Coverage focus MUST prioritize risk areas before breadth.
- Tests MUST run automatically on PR via CI; failures block merge.
- Deterministic test data (fixed audio samples metadata) MUST be used; avoid random seeds without explicit seeding.
- Snapshot tests MAY be used for structured feedback payloads but MUST assert key actionable fields explicitly.
- E2E/browser tests are deferred (document in backlog); DO NOT block release.

---

## III. User Experience Consistency

Rationale: Clear, accessible, fast UI increases adoption and creates trust in AI-driven feedback.

Requirements:
- Mobile-first responsive design; layouts MUST remain usable at <375px width.
- Styling MUST use TailwindCSS utility classes; no ad hoc inline styles except dynamic calculations.
- Page load for primary routes (dashboard, upload, feedback viewing) MUST complete initial render ≤ 3s on standard broadband.
- All async operations MUST show a visible progress or skeleton (e.g., "Transcribing…", "Analyzing…").
- Error messages MUST be actionable and contextual: e.g., "Upload failed: unsupported audio format (MP3/WAV only)."
- Accessibility: ARIA roles, focus order, keyboard navigation, color contrast WCAG AA minimum.
- Branding: "OrateIQ" name and logo alt text "OrateIQ Logo – Public Speaking Improvement" present in navbar.
- Modals MUST offer both a close icon and a labeled button ("Close", "Cancel"), and trap focus.
- Progressive disclosure: advanced metrics (tone variation histogram, filler word trend) hidden until user has ≥2 recordings.
- Distinction between AI vs. human evaluator feedback via clear labels/tags.
- No auto-playing audio; user-triggered playback only.
- Performance timing (transcription progress) MUST update at least every 10s while processing.

---

## IV. Role-Based Access & Privacy

Rationale: Users trust OrateIQ with sensitive performance recordings; misuse destroys credibility and violates compliance.

Requirements:
- Roles: Speaker, Evaluator, Administrator; stored as explicit role claims.
- Authentication REQUIRED before accessing any recording, feedback, goal, or evaluator feature.
- Speakers own their data: export (JSON + CSV metrics) and delete capabilities MUST exist; deletion MUST cascade to derived feedback unless retention required for audit (log anonymized only).
- No AI model training on user data without explicit opt-in flag (`user.aiTrainingConsent = true`).
- Recordings private by default; sharing MUST require explicit invitation mapping (speaker → evaluator relationship record).
- Evaluators MAY ONLY access recordings with granted permission; access checks MUST log denial with reason.
- GDPR compliance: user deletion triggers irreversible purge of personal data except minimal audit references.
- Data retention configurable per user (e.g., 180-day auto-purge) with warning notices before purge.
- Audit trails MUST log: login/logout, recording access, feedback submission, deletion, role changes.
- Authorization failure messages MUST be specific: examples:
	- "Authentication required to access recordings"
	- "Admin access required"
	- "Access Denied: You don't have permission to access this recording"
- Sensitive pages MUST enforce server-side authorization (do not rely solely on client hiding UI elements).
- AES at rest, TLS in transit; JWT/OAuth2 tokens with short-lived access and refresh rotation.

---

## V. AI & Speech Processing Standards

Rationale: Abstraction prevents provider lock-in and enables future engine improvements without systemic rewrites.

Requirements:
- AI service access MUST use adapter interfaces (`TranscriptionProvider`, `FeedbackGenerator`).
- Provider choice MUST be runtime-configurable via environment variables.
- Business logic MUST NOT import provider SDK directly; rely on adapters.
- Pipeline: Upload → Transcription → Analysis → Feedback; each stage MUST emit status events for UI consumption.
- Failure handling MUST degrade gracefully with user-facing guidance ("Transcription temporarily unavailable – retry in a few minutes.").
- Distinguish feedback sources (AI vs. Evaluator) with metadata `source: "AI" | "HUMAN"`.
- Unified progress tracking MUST aggregate both feedback sources for improvement charts.
- Feedback quality standards (Actionable, Constructive, Measurable, Personalized) MUST be enforced via validation before persistence.
- Metrics (filler word count, average words/minute, pause frequency, tone variance index) MUST be versioned to allow evolution.
- Latency and accuracy metrics for providers MUST be logged for monitoring (p95 transcription duration, error rate, confidence scores).
- Reprocessing MUST store previous version for longitudinal comparison (do not overwrite historical scores without version tag).

---

## VI. Performance Requirements

Rationale: Predictable performance sustains user confidence and supports growth to large concurrent usage.

Targets:
- Audio upload ≤ 30s under normal conditions (≤50MB files baseline).
- AI feedback available ≤ 5 minutes from analysis start.
- Page initial render ≤ 3s; non-AI API responses < 1s p95.
- Support 10,000 concurrent users; 10,000 recordings/day baseline capacity.
- Uptime target 99.9% with documented backup & recovery.

Standards:
- Structured timing logs MUST record stage durations (upload, transcription, analysis, feedback assembly).
- No premature caching layer; correctness > optimization in MVP.
- Audio compression settings MUST balance quality/size (recommend: mono 44.1kHz, reasonable bitrate ~96–128 kbps for analysis).
- Capacity considerations documented in deployment spec before scaling changes.

---

## VII. Deployment Strategy

Rationale: Consistent containerized environments reduce configuration drift and simplify scaling/migration.

Requirements:
- Frontend, backend, database run in separate Docker containers for local and cloud.
- `docker-compose.yml` MUST allow single-command startup (`docker compose up`).
- Environment configuration in `.env`; example values mirrored in `.env.example` (no secrets committed).
- Cloud (Azure) deployment MUST reuse same built image artifacts (no rebuild with divergent configs).
- Separate environment configs (dev/staging/prod) specify AI provider endpoints and resource tiers.
- Deployment docs MUST cover: local setup, environment variable configuration, container lifecycle, rollback procedure.
- Health endpoints (`/health`, `/ready`) MUST reflect readiness of transcription adapter and database connection.

---

## VIII. Technology Choices & Constraints

Rationale: Clear constraints prevent tech sprawl and maintain maintainability.

Standards:
- Core stack: MERN (React, Express/Node, MongoDB) with Azure Cognitive + Azure OpenAI initially.
- Libraries MUST be well-maintained (recent commits < 6 months old, stable releases).
- Migration path to microservices MUST be enabled by clear domain boundaries (upload, transcription, analysis, feedback, auth).
- Schema changes MUST include migration scripts and seed data updates; failing to update seeds is non-compliant.
- Feature specs MUST document role/auth requirements explicitly; absence is a constitution violation.
- Logging MUST use structured format (JSON) with correlation IDs for multi-stage processing.
- No experimental libraries in critical path without documented risk assessment.

---

## IX. Deferred & Non-Goals (Current Phase)

Rationale: Explicitly limiting scope maintains delivery velocity and prevents dilution of MVP value.

Out of Scope (MUST NOT be implemented now):
- Real-time coaching during live presentations.
- Video or body language analysis (audio-only focus).
- Social networking features (profiles/follows/feed).
- Live audience feedback integration.
- Payment/billing infrastructure.
- Evaluator marketplace or automated matching.
- Evaluator certification / rating systems.
- End-to-end browser testing (deferred).
- Cross-service caching layer / CDN.
- Full CI/CD automation beyond basic build + test.
- Advanced/novel audio transformations without validated need.

---

## X. Governance

Rationale: Controlled evolution ensures stability and integrity of development practices.

Rules:
- Amendment via Pull Request including rationale, version bump, migration notes, and Sync Impact Report.
- Versioning:
	- MAJOR: Breaking principle changes/removals requiring refactor.
	- MINOR: New sections or substantial expansions.
	- PATCH: Clarifications/typos/non-semantic refinements.
- Sync Impact Report MUST list: version change, modified sections, added/removed sections, template/documentation updates, deferred TODOs.
- Constitution supersedes conflicting internal guides; discrepancies MUST be resolved by updating guides to align.
- Compliance review REQUIRED on every feature spec and plan (use Constitution Check gate).
- Enforcement: PR reviewers MUST block merges on non-compliance unless explicit, documented exception with mitigation timeline.

---

## XI. Development Workflow Guidance

Rationale: Structured, incremental delivery produces reliable progress and enables rapid validation.

Standards:
- Tasks organized by user story; each story MUST be independently testable.
- MVP-first: deliver first recording → AI feedback loop before advanced features.
- Task granularity: 1–2 hour target; larger tasks MUST be split.
- Parallel-safe tasks marked `[P]`; MUST verify no hidden shared resource dependency.
- Feature specs MUST include: Role/auth mapping, AI abstraction usage, privacy/data ownership implications, performance expectations, feedback quality adherence.
- Acceptance criteria MUST assert access control for every sensitive operation (recording access, feedback viewing, deletion, evaluator invitation).
- Constitution compliance checklist MUST be part of story approval.
- Logging and metrics instrumentation tasks MUST accompany creation of new pipeline stages.
- Refactors MUST include validation tests and documentation updates before merge.

---

**Version: 1.0.0 | Ratified: 2025-11-29 | Last Amended: 2025-11-29**

