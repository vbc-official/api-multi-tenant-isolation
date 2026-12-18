#!/usr/bin/env python3
"""Python runner and input validator for api-multi-tenant-isolation."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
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
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def export_markdown_report(payload: Dict[str, Any], out_path: Path) -> None:
    """Write a complete Markdown audit and checklist report to disk."""
    validation = validate_payload(payload)
    sections = [
        render_runbook(payload),
        "",
        "## Readiness Assessment",
        f"- Ready: {validation['ready']}",
        f"- Readiness Score: {validation['readinessPercent']}%",
        f"- Missing Fields: {', '.join(validation['missingFields']) or 'None'}",
        "",
        "## Key Rules & Guardrails",
    ]
    for rule in SKILL_SPEC["rules"]:
        sections.append(f"- {rule}")
    sections.append("")
    sections.append("## Common Pitfalls")
    for pitfall in SKILL_SPEC["pitfalls"]:
        sections.append(f"- {pitfall}")
    out_path.write_text("\n".join(sections) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
