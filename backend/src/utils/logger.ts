import pino from 'pino';

// Base logger configuration with redaction and ISO time
export const baseLogger = pino({
  level: process.env.LOG_LEVEL || 'info',
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: ['req.headers.authorization', 'password', 'token'],
    censor: '[REDACTED]'
  }
});

// Standard field normalizer
function normalizeFields(fields: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (v === undefined) continue;
    out[k] = v;
  }
  return out;
}

export interface LogContext {
  correlationId?: string;
  speechId?: string;
  userId?: string;
  stage?: string; // processing stage
  jobId?: string;
}

export function withCorrelationId(correlationId?: string) {
  return baseLogger.child({ correlationId });
}

export function createLogger(ctx: LogContext = {}) {
  const child = baseLogger.child(normalizeFields(ctx));
  return {
    info(fields: Record<string, any>, msg?: string) {
      child.info({ ...normalizeFields(fields) }, msg);
    },
    warn(fields: Record<string, any>, msg?: string) {
      child.warn({ ...normalizeFields(fields) }, msg);
    },
    error(fields: Record<string, any>, msg?: string) {
      child.error({ ...normalizeFields(fields) }, msg);
    },
    debug(fields: Record<string, any>, msg?: string) {
      child.debug({ ...normalizeFields(fields) }, msg);
    },
    child(extra: LogContext) {
      return createLogger({ ...ctx, ...extra });
    }
  };
}

// Convenience helper for pipeline stages
export function stageLogger(base: LogContext, stage: string) {
  return createLogger({ ...base, stage });
}
