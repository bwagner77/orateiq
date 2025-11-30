export type Env = {
  NODE_ENV: string;
  PORT: number;
  MONGODB_URI: string;
  JWT_SECRET: string;
  READINESS_CHECK_STRICT: boolean;
};

export function loadEnv(): Env {
  const required = ['MONGODB_URI', 'JWT_SECRET'];
  required.forEach((k) => {
    if (!process.env[k]) throw new Error(`Missing required env: ${k}`);
  });
  return {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: Number(process.env.PORT || 3000),
    MONGODB_URI: process.env.MONGODB_URI!,
    JWT_SECRET: process.env.JWT_SECRET!,
    READINESS_CHECK_STRICT: String(process.env.READINESS_CHECK_STRICT || 'false') === 'true',
  };
}
