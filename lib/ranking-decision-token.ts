import { createHmac, timingSafeEqual } from "node:crypto";
import { getTokenSecret } from "@/lib/env";

let _secret: string | null = null;
function getSecret(): string {
  if (!_secret) _secret = getTokenSecret();
  return _secret;
}

const ALGORITHM = "sha256";
const DECISION_TTL_MS = 30 * 60 * 1000;
const CLICK_TTL_MS = 60 * 60 * 1000;

function sign(payload: string): string {
  return createHmac(ALGORITHM, getSecret()).update(payload).digest("base64url");
}

function verifySig(payload: string, sig: string): boolean {
  try {
    const a = Buffer.from(sig, "base64url");
    const b = Buffer.from(sign(payload), "base64url");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export interface DecisionTokenPayload {
  profile_id: string;
  slug: string;
  decision_key: string;
  context_key: string;
  link_ids: string[];
  positions: number[];
  issued_at: number;
}

export interface ClickTokenPayload {
  profile_id: string;
  slug: string;
  decision_key: string;
  link_id: string;
  position: number;
  issued_at: number;
}

export function buildDecisionToken(payload: DecisionTokenPayload): string {
  const data = JSON.stringify(payload);
  const sig = sign(data);
  const body = Buffer.from(data).toString("base64url");
  return `${body}.${sig}`;
}

export function parseDecisionToken(token: string): DecisionTokenPayload | null {
  const idx = token.indexOf(".");
  if (idx < 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const data = Buffer.from(body, "base64url").toString("utf8");
  if (!verifySig(data, sig)) return null;
  try {
    const p = JSON.parse(data) as DecisionTokenPayload;
    if (Date.now() - p.issued_at > DECISION_TTL_MS) return null;
    return p;
  } catch {
    return null;
  }
}

export function buildClickToken(payload: ClickTokenPayload): string {
  const data = JSON.stringify(payload);
  const sig = sign(data);
  const body = Buffer.from(data).toString("base64url");
  return `${body}.${sig}`;
}

export function parseClickToken(token: string): ClickTokenPayload | null {
  const idx = token.indexOf(".");
  if (idx < 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const data = Buffer.from(body, "base64url").toString("utf8");
  if (!verifySig(data, sig)) return null;
  try {
    const p = JSON.parse(data) as ClickTokenPayload;
    if (Date.now() - p.issued_at > CLICK_TTL_MS) return null;
    return p;
  } catch {
    return null;
  }
}

export function buildDecisionKey(profileId: string, slug: string, contextKey: string): string {
  return `${profileId}:${slug}:${contextKey}:${Date.now().toString(36)}`;
}