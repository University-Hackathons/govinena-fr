import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDeploymentEnv } from "../src/config/deployment-env.ts";

const valid = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
  API_BASE_URL: "https://api.example.com",
  NEXT_PUBLIC_SITE_URL: "https://govinena.example.com",
};

test("valid production configuration passes", () => {
  assert.deepEqual(checkDeploymentEnv(valid, true), { errors: [], warnings: [] });
});

test("missing or unsafe values are reported by name only", () => {
  const { errors } = checkDeploymentEnv(
    { SUPABASE_URL: "http://project.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc123", MAPBOX_ACCESS_TOKEN: "sk.secret" },
    true,
  );
  assert.ok(errors.some((e) => e.includes("API_BASE_URL")));
  assert.ok(errors.some((e) => e.includes("never a secret")));
  assert.ok(errors.some((e) => e.includes("must use https")));
  assert.ok(errors.some((e) => e.includes("MAPBOX_ACCESS_TOKEN")));
  assert.ok(errors.every((e) => !e.includes("abc123") && !e.includes("sk.secret")));
});

test("development tolerates local URLs; production warns about site URL", () => {
  const local = { ...valid, SUPABASE_URL: "http://127.0.0.1:54321", API_BASE_URL: "http://localhost:8000", NEXT_PUBLIC_SITE_URL: undefined };
  assert.deepEqual(checkDeploymentEnv(local, false).errors, []);
  const report = checkDeploymentEnv({ ...valid, NEXT_PUBLIC_SITE_URL: undefined, API_BASE_URL: "http://api.example.com" }, true);
  assert.equal(report.errors.length, 0);
  assert.equal(report.warnings.length, 2);
});
