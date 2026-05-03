export const isDev = process.env.NODE_ENV === "development" || process.env.NODE_ENV === undefined;

function loadEnv() {
  const REQUIRED_ENV_VARS = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  } as const;

  type EnvKey = keyof typeof REQUIRED_ENV_VARS;

  const missing: EnvKey[] = [];

  for (const [key, value] of Object.entries(REQUIRED_ENV_VARS)) {
    if (!value) missing.push(key as EnvKey);
  }

  const tokenSecret = process.env.TOKEN_SECRET;

  if (!tokenSecret) {
    if (isDev) {
      console.warn(
        "[LinkForge] TOKEN_SECRET is not set. In development mode, a temporary secret will be used. " +
        "For production, set TOKEN_SECRET in your environment. " +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\""
      );
    } else {
      throw new Error(
        `Missing required environment variable: TOKEN_SECRET. ` +
        `Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"`
      );
    }
  }

  return { missing, tokenSecret };
}

const { missing, tokenSecret } = loadEnv();

export function getEnv(key: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_ANON_KEY" | "SUPABASE_SERVICE_ROLE_KEY"): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. Found ${missing.length} missing total: ${missing.join(", ")}. Copy .env.example to .env.local and set all values.`
    );
  }
  return value;
}

export function getTokenSecret(): string {
  if (tokenSecret) return tokenSecret;
  return "linkforge-dev-temp-secret-" + process.env.NODE_ENV + "-do-not-use-in-production";
}

export function getOptionalEnv(key: string): string | undefined {
  return process.env[key] || undefined;
}