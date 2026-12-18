# Multi-Tenant SaaS Request Scoping and Tenant Data Isolation (Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant)

> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-multi-tenant-isolation` | **License:** MIT

- **EN:** Architects secure multi-tenant SaaS backends with request-scoped tenant context, PostgreSQL Row-Level Security (RLS), tenant-aware caching/queues, and cross-tenant leak prevention.
- **VI:** **Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant** - Thiết kế backend SaaS multi-tenant bảo mật với ngữ cảnh tenant theo request, PostgreSQL Row-Level Security (RLS), caching/queue theo tenant và ngăn rò rỉ dữ liệu chéo.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Multi-Tenant SaaS Request Scoping and Tenant Data Isolation** (**Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Building B2B SaaS platforms where multiple organizations share application servers and database clusters.
- Hardening an existing single-tenant or naive WHERE tenant_id = ? codebase against IDOR and cross-tenant data leaks.
- Designing per-tenant rate limits, encryption, or noisy-neighbor isolation.

**Sample Prompts (EN / VI):**
- *"Use `api-multi-tenant-isolation` to execute Multi-Tenant SaaS Request Scoping and Tenant Data Isolation for my current project."*
- *"Áp dụng skill `api-multi-tenant-isolation` (Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Multi-Tenant SaaS Request Scoping and Tenant Data Isolation."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Derive tenant_id from verified credentials only: extract tenant identity from the verified JWT/session or subdomain-to-tenant lookup, never from an unverified request body or query param.
- Defense in depth at the database layer: enforce PostgreSQL Row-Level Security (RLS) so even a buggy query without a WHERE clause cannot return another tenant's rows.
- Tenant-scope every side channel: prefix Redis keys, S3 paths, search indexes, and background job payloads with tenant_id.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Tenancy Model** | Shared schema with RLS (most common), schema-per-tenant, or database-per-tenant for enterprise. |
| **Tenant Resolution** | JWT org_id claim, X-Tenant-ID validated against user memberships, or custom subdomain routing. |
| **Database Stack** | PostgreSQL 14+ with connection pooling (PgBouncer transaction pooling vs session pooling). |
| **Compliance Needs** | SOC2/HIPAA/GDPR isolation, per-tenant data residency, or customer-managed keys. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Tenancy Model": "<Shared schema with RLS (most common), schema-per>",
  "Tenant Resolution": "<JWT org_id claim, X-Tenant-ID validated against >",
  "Database Stack": "<PostgreSQL 14+ with connection pooling (PgBounce>",
  "Compliance Needs": "<SOC2/HIPAA/GDPR isolation, per-tenant data resid>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

### Step 1: Establish Verified Tenant Context Middleware
  - Resolve tenant_id from the authenticated token/session and verify the caller holds an active membership in that tenant.
  - Store tenant_id in AsyncLocalStorage (Node), contextvars (Python), or context.Context (Go) for the duration of the request.

### Step 2: Enforce PostgreSQL Row-Level Security (RLS)
  - Enable ALTER TABLE ... ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY on all tenant-owned tables.
  - Create policies using current_setting('app.current_tenant_id', true)::uuid and set SET LOCAL app.current_tenant_id = $1 inside every DB transaction.

### Step 3: Configure Connection Pooling Safely
  - Use SET LOCAL (transaction-scoped) rather than SET (session-scoped) so PgBouncer transaction pooling never leaks tenant context to the next request.
  - Ensure the application DB role does NOT have BYPASSRLS or superuser privileges.

### Step 4: Scope Caches, Queues, and Storage
  - Require tenant_id in all cache key builders (cache:{tenant_id}:...) and search index filters.
  - Propagate tenant_id explicitly in background job payloads and re-establish RLS transaction context inside workers.

### Step 5: Write Cross-Tenant Penetration Tests
  - Create automated tests with Tenant A and Tenant B fixtures attempting GET/PATCH/DELETE across each other's resource IDs.
  - Verify queries executed without explicit WHERE tenant_id still return zero rows for other tenants under RLS.

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- Always use SET LOCAL app.current_tenant_id inside a transaction block; never rely on session-level SET with pooled connections.
- Application runtime DB user must NEVER be a PostgreSQL superuser or table owner without FORCE ROW LEVEL SECURITY.
- Cross-tenant admin/support access must use a separate audited role and explicit break-glass logging.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Running the app as the postgres superuser, which silently bypasses all RLS policies.
- [!] Using session-level SET app.current_tenant_id with PgBouncer transaction mode, leaking Tenant A's context into Tenant B's pooled connection.
- [!] Accepting tenant_id from req.body without verifying the authenticated user belongs to that tenant.

### Verification Checklist
- [ ] Auth + tenant-membership middleware propagating verified tenant_id.
- [ ] PostgreSQL RLS policies with FORCE ROW LEVEL SECURITY and non-superuser app role.
- [ ] Tenant-scoped cache, queue, and storage key conventions.
- [ ] Automated cross-tenant isolation test suite passing.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/api-multi-tenant-isolation.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\api-multi-tenant-isolation` (Windows) or `~/.gemini/config/plugins/api-multi-tenant-isolation` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/api-multi-tenant-isolation/` into `.agents/skills/api-multi-tenant-isolation` or `.claude/skills/api-multi-tenant-isolation`.

### Repository Layout / Cấu trúc tệp
```text
api-multi-tenant-isolation/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/api-multi-tenant-isolation/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
