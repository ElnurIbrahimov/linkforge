import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const MIGRATIONS_DIR = path.resolve(__dirname, "../supabase/migrations");

function loadMigrations(): string[] {
  const files = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith(".sql")).sort();
  return files.map(f => fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8"));
}

const USER_DATA_TABLES = ["profiles", "links", "social_links", "analytics_events", "collected_emails"];
const SERVICE_ROLE_ONLY_TABLES = ["webhook_queue"];

describe("RLS Isolation (multi-tenant architecture checks)", () => {
  const migrations = loadMigrations();
  const allSql = migrations.join("\n");

  it("all user-data tables have RLS enabled", () => {
    for (const table of USER_DATA_TABLES) {
      const rlsPattern = new RegExp(`ALTER\\s+TABLE\\s+${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i");
      expect(rlsPattern.test(allSql), `${table} missing RLS`).toBe(true);
    }
  });

  it("service-role-only tables may not need RLS (admin-only access)", () => {
    for (const table of SERVICE_ROLE_ONLY_TABLES) {
      const rlsPattern = new RegExp(`ALTER\\s+TABLE\\s+${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i");
      expect(rlsPattern.test(allSql), `${table} unexpectedly has RLS — only accessed via service role`).toBe(false);
    }
  });

  it("all user-data tables have at least one policy", () => {
    for (const table of USER_DATA_TABLES) {
      const policyPattern = new RegExp(`CREATE\\s+POLICY[^;]+ON\\s+${table}`, "i");
      expect(policyPattern.test(allSql), `${table} has no RLS policy`).toBe(true);
    }
  });

  it("profiles table has public read policy", () => {
    const publicRead = /CREATE\s+POLICY[^;]+ON\s+profiles[^;]*FOR\s+SELECT[^;]*USING\s*\(\s*true\s*\)/i.test(allSql);
    expect(publicRead).toBe(true);
  });

  it("links and social_links have public read policy", () => {
    for (const table of ["links", "social_links"]) {
      const publicRead = new RegExp(`CREATE\\s+POLICY[^;]+ON\\s+${table}[^;]*FOR\\s+SELECT[^;]*USING\\s*\\(\\s*true\\s*\\)`, "i").test(allSql);
      expect(publicRead, `${table} missing public SELECT policy`).toBe(true);
    }
  });

  it("each user-data table has policies referencing ownership", () => {
    for (const table of USER_DATA_TABLES) {
      const policies = allSql.match(new RegExp(`CREATE\\s+POLICY[^;]+ON\\s+${table}[^;]*;`, "gi")) || [];
      expect(policies.length, `${table} has no policies`).toBeGreaterThan(0);
      const hasOwnershipCheck = policies.some(p => /user_id|auth\.uid|profile_id/.test(p));
      expect(hasOwnershipCheck, `${table} policies don't reference ownership`).toBe(true);
    }
  });
});