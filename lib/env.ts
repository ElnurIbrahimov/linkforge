const REQUIRED_ENV_VARS = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  TOKEN_SECRET: process.env.TOKEN_SECRET,
} as const;

type EnvKey = keyof typeof REQUIRED_ENV_VARS;

const missing: EnvKey[] = [];

for (const [key, value] of Object.entries(REQUIRED_ENV_VARS)) {
  if (!value) missing.push(key as EnvKey);
}

export function getEnv(key: EnvKey): string {
  const value = REQUIRED_ENV_VARS[key];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. Found ${missing.length} missing total: ${missing.join(", ")}. Copy .env.example to .env.local and set all values.`
    );
  }
  return value;
}

export function getOptionalEnv(key: string): string | undefined {
  return process.env[key] || undefined;
}

export function validateEnvAtStartup(): void {
  if (missing.length > 0) {
    throw new Error(
      `Cannot start: ${missing.length} required environment variables are missing: ${missing.join(", ")}. Copy .env.example to .env.local and set all values.`
    );
  }
}
