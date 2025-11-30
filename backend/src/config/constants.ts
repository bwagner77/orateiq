// Centralized backend constants (T164)

export const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
} as const;

export const SPEECH_STATUSES = [
  'uploaded',
  'transcribing',
  'analyzing',
  'generating_feedback',
  'feedback_ready',
  'failed',
  'archived',
] as const;

export const LIMITS = {
  MAX_FILE_BYTES: 104_857_600, // 100MB
  MIN_DURATION_SEC: 10,
  MAX_DURATION_SEC: 1800, // 30 min
  DEFAULT_SAS_TTL: 600,
  MIN_SAS_TTL: 300,
  MAX_SAS_TTL: 3600,
  PREFERRED_MAX_SAS_TTL: 900,
} as const;

export type SpeechStatus = typeof SPEECH_STATUSES[number];
