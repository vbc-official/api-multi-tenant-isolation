#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
