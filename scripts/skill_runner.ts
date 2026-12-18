import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
  "id": "041",
  "slug": "api-multi-tenant-isolation",
  "title": "Multi-Tenant SaaS Request Scoping and Tenant Data Isolation",
  "description": "Architects secure multi-tenant SaaS backends with request-scoped tenant context, PostgreSQL Row-Level Security (RLS), tenant-aware caching/queues, and cross-tenant leak prevention.",
  "category": "Backend & API Architecture",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Tenancy Model",
      "detail": "Shared schema with RLS (most common), schema-per-tenant, or database-per-tenant for enterprise."
    },
    {
      "field": "Tenant Resolution",
      "detail": "JWT org_id claim, X-Tenant-ID validated against user memberships, or custom subdomain routing."
    },
    {
      "field": "Database Stack",
      "detail": "PostgreSQL 14+ with connection pooling (PgBouncer transaction pooling vs session pooling)."
    },
    {
      "field": "Compliance Needs",
      "detail": "SOC2/HIPAA/GDPR isolation, per-tenant data residency, or customer-managed keys."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Establish Verified Tenant Context Middleware",
      "actions": [
        "Resolve tenant_id from the authenticated token/session and verify the caller holds an active membership in that tenant.",
        "Store tenant_id in AsyncLocalStorage (Node), contextvars (Python), or context.Context (Go) for the duration of the request."
      ]
    },
    {
      "stepTitle": "Enforce PostgreSQL Row-Level Security (RLS)",
      "actions": [
        "Enable ALTER TABLE ... ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY on all tenant-owned tables.",
        "Create policies using current_setting('app.current_tenant_id', true)::uuid and set SET LOCAL app.current_tenant_id = $1 inside every DB transaction."
      ]
    },
    {
      "stepTitle": "Configure Connection Pooling Safely",
      "actions": [
        "Use SET LOCAL (transaction-scoped) rather than SET (session-scoped) so PgBouncer transaction pooling never leaks tenant context to the next request.",
        "Ensure the application DB role does NOT have BYPASSRLS or superuser privileges."
      ]
    },
    {
      "stepTitle": "Scope Caches, Queues, and Storage",
      "actions": [
        "Require tenant_id in all cache key builders (cache:{tenant_id}:...) and search index filters.",
        "Propagate tenant_id explicitly in background job payloads and re-establish RLS transaction context inside workers."
      ]
    },
    {
      "stepTitle": "Write Cross-Tenant Penetration Tests",
      "actions": [
        "Create automated tests with Tenant A and Tenant B fixtures attempting GET/PATCH/DELETE across each other's resource IDs.",
        "Verify queries executed without explicit WHERE tenant_id still return zero rows for other tenants under RLS."
      ]
    }
  ],
  "rules": [
    "Always use SET LOCAL app.current_tenant_id inside a transaction block; never rely on session-level SET with pooled connections.",
    "Application runtime DB user must NEVER be a PostgreSQL superuser or table owner without FORCE ROW LEVEL SECURITY.",
    "Cross-tenant admin/support access must use a separate audited role and explicit break-glass logging."
  ],
  "pitfalls": [
    "Running the app as the postgres superuser, which silently bypasses all RLS policies.",
    "Using session-level SET app.current_tenant_id with PgBouncer transaction mode, leaking Tenant A's context into Tenant B's pooled connection.",
    "Accepting tenant_id from req.body without verifying the authenticated user belongs to that tenant."
  ],
  "checklist": [
    "Auth + tenant-membership middleware propagating verified tenant_id.",
    "PostgreSQL RLS policies with FORCE ROW LEVEL SECURITY and non-superuser app role.",
    "Tenant-scoped cache, queue, and storage key conventions.",
    "Automated cross-tenant isolation test suite passing."
  ]
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
