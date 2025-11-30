# OrateIQ Development Guidelines

Auto-generated from feature plans. Last updated: 2025-11-29

## Active Technologies
- [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION] + [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION] (001-core-speech-analysis)
- [if applicable, e.g., PostgreSQL, CoreData, files or N/A] (001-core-speech-analysis)

- React (frontend)
- Express / Node.js (backend)
- MongoDB
- Azure Cognitive Services (speech-to-text via adapter)
- Azure OpenAI (feedback generation via adapter)
- TailwindCSS (styling)
- Docker + docker-compose

## Project Structure

```text
frontend/
	src/components/
	src/pages/
	src/services/
backend/
	src/controllers/
	src/services/
	src/adapters/        # AI provider abstractions
	src/models/
	src/middleware/
	src/config/
tests/
	unit/
	integration/
	contract/
docs/
```

## Commands

- `docker compose up` – start local stack
- `npm run lint` / `npm run format` – code quality gates
- `npm test` – run unit/integration tests

## Code Style

- Prettier (2 spaces) mandatory; no merging unformatted code.
- Naming: descriptive domain terms (`EvaluatorInvitation`, `FeedbackMetricsAggregator`).
- Comments: explain rationale (retry strategy), never restate code.
- Tailwind utility classes for layout; component-level variants via config.
- Error messages actionable & branded ("Access Denied: You don't have permission to access this recording").
- Structured logging JSON: include `requestId`, `stage`, `durationMs` for pipeline steps.

## AI Adapter Pattern

- No direct Azure/OpenAI SDK calls outside `src/adapters/`.
- Adapters expose stable interfaces; switching provider only changes implementation.

## RBAC & Privacy

- Middleware enforces role claims (Speaker/Evaluator/Admin).
- Recording access validated on every protected route.
- Export & delete operations logged with audit record.

## Testing Guidance

- Mock all external AI calls; assert adapter contract only.
- Integration tests cover end-to-end pipeline state transitions.
- Coverage emphasis: upload controller, analysis service, RBAC middleware.

## Performance Targets

- Upload ≤30s; feedback ≤5m; API <1s p95; page render ≤3s.
- Log stage timings; investigate regressions >20% from baseline.

## Recent Changes
- 001-core-speech-analysis: Added [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION] + [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION]

- [Placeholder] Will list last 3 merged feature increments.

<!-- MANUAL ADDITIONS START -->
<!-- Add temporary clarifications here; remove once codified in constitution -->
<!-- MANUAL ADDITIONS END -->
