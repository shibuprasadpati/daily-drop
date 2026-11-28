import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const SCHEMA_SQL = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0001_initial_schema.sql"),
  "utf8"
);
const RLS_SQL = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0002_rls_and_storage.sql"),
  "utf8"
);
const RPC_SQL = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0003_transactional_rpcs.sql"),
  "utf8"
);
const GRANTS_SQL = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0004_schema_grants.sql"),
  "utf8"
);

describe("Supabase Schema, RLS & Transactional Safety Verification", () => {
  const tablesInSchema = Array.from(
    SCHEMA_SQL.matchAll(/CREATE TABLE public\.([a-z_]+)/g)
  ).map((m) => m[1]!);

  it("enables ROW LEVEL SECURITY on every single public table", () => {
    expect(tablesInSchema.length).toBeGreaterThanOrEqual(40);
    for (const table of tablesInSchema) {
      expect(RLS_SQL).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`
      );
    }
  });

  it("prevents floating-point monetary storage", () => {
    expect(SCHEMA_SQL).not.toMatch(/\b(FLOAT|DOUBLE PRECISION|REAL)\b/i);
  });

  it("prevents client self-approval for sellers and products in RLS", () => {
    expect(RLS_SQL).toContain("status = 'pending_approval'");
    expect(RLS_SQL).toContain("is_published = FALSE");
    expect(RLS_SQL).toContain("is_featured = FALSE");
    expect(RLS_SQL).toContain("seller-kyc-private");
  });

  it("prevents client-selected admin roles in auth bootstrap trigger", () => {
    expect(RPC_SQL).toContain("VALUES (NEW.id, 'customer')");
    expect(RPC_SQL).not.toContain("raw_user_meta_data->>'role'");
  });

  it("uses row-level inventory locking and immutable snapshots in order RPC", () => {
    expect(RPC_SQL).toContain("FOR UPDATE OF inv");
    expect(RPC_SQL).toContain("commission_amount_snapshot");
    expect(RPC_SQL).toContain("ON CONFLICT (seller_order_id) DO NOTHING");
  });

  it("grants required schema and table permissions while restricting anon on private tables", () => {
    expect(GRANTS_SQL).toContain("GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role");
    expect(GRANTS_SQL).toContain("REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon");
    expect(GRANTS_SQL).toContain("GRANT SELECT (id, full_name) ON public.profiles TO anon");
  });
});
