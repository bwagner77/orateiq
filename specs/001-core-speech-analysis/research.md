# Research – Feature 001 Core Speech Analysis

Decision records resolving NEEDS CLARIFICATION, best practices, and integration patterns.

## Logger Choice
- Decision: Use `pino` for structured JSON logging.
- Rationale: High performance, widespread adoption, child loggers with bindings for `correlationId` and `userId`.
- Alternatives considered: `winston` (flexible transports, slower), `bunyan` (less active).

## Email Provider
- Decision: Use `nodemailer` with SMTP for MVP.
- Rationale: Local/dev-friendly and supports multiple providers; emails are non-critical.
- Alternatives considered: SendGrid/SES adapters (future), in-app only.

## STT Ingestion Strategy
- Decision: Generate short-lived SAS URL; if SDK requires local file, download to temp and pass to Azure Speech SDK.
- Rationale: Keeps blobs private; compatible with Azure SDK; avoids long-lived public URLs.
- Alternatives considered: Direct stream from client (complicates worker), permanent links (security risk).

## Queue Implementation
- Decision: Persistent queue via `processing_jobs` MongoDB collection.
- Rationale: Simple MVP, atomic `findOneAndUpdate` claim, easy dead-letter rules.
- Alternatives considered: RabbitMQ/Azure Queue (extra infra), Redis (requires durable backup).

## Retry & Backoff
- Decision: Max attempts 3; exponential backoff for rate-limited AI APIs.
- Rationale: Prevents thundering herd; balances user latency and provider limits.
- Alternatives considered: Unlimited retries (risk loops), fixed delay (less adaptive).

## Feedback Validation
- Decision: Strict schema validation on AI JSON before save; reject and retry on invalid.
- Rationale: Prevents corrupt data; aligns with Constitution AI standards.
- Alternatives considered: Lenient parse (risk inconsistency).

## Security for Audio Delivery
- Decision: On-demand SAS URL generation with TTL ≤ 600s.
- Rationale: Limits exposure; auditable; client gets expiry metadata.
- Alternatives considered: Pre-generated URLs (stale/unsafe), streaming proxy (future).

## Observability
- Decision: Stage timing logs (upload/transcribe/analyze/feedback), correlation IDs in all logs, minimal PII.
- Rationale: Aids debugging and performance tracking; GDPR-conscious.
- Alternatives considered: Verbose content logs (non-compliant).

## Frontend Polling Interval
- Decision: 10s polling for status until `feedback_ready`.
- Rationale: Balance freshness and load; simple MVP.
- Alternatives considered: WebSockets/SSE (future), shorter intervals (load).

## Testing Frameworks
- Decision: Backend Jest + Supertest + MongoDB Memory Server; Frontend Vitest + React Testing Library.
- Rationale: Fast, isolated, widely used; memory server simplifies DB tests.
- Alternatives considered: Mocha/Chai, Cypress (deferred E2E).

## Data Model Embedding
- Decision: Embed `audioMetadata`, `transcript`, `speechAnalysis` within `Speech`.
- Rationale: Single-document lifecycle; fewer joins; aligns with MVP.
- Alternatives considered: Separate collections (adds complexity; may revisit when scaling).
