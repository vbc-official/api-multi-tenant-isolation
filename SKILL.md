---
name: api-multi-tenant-isolation
description: >-
  Use when: Building B2B SaaS platforms where multiple organizations share application servers and database clusters. Architects secure multi-tenant SaaS backends with request-scoped tenant context, PostgreSQL Row-Level Security (RLS), tenant-aware caching/queues, and cross-tenant leak prevention. Produces: Auth + tenant-membership middleware propagating verified tenant_id. | Kích hoạt khi cần: Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant - Thiết kế backend SaaS multi-tenant bảo mật với ngữ cảnh tenant theo request, PostgreSQL Row-Level Security (RLS), caching/queue theo tenant và ngăn rò rỉ dữ liệu chéo..
---

# Multi-Tenant SaaS Request Scoping and Tenant Data Isolation (Phân tách Request và Cô lập Dữ liệu cho SaaS Multi-Tenant)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Backend & API Architecture | **Repository:** `vbc-official/api-multi-tenant-isolation`
> **VI Summary:** Thiết kế backend SaaS multi-tenant bảo mật với ngữ cảnh tenant theo request, PostgreSQL Row-Level Security (RLS), caching/queue theo tenant và ngăn rò rỉ dữ liệu chéo.

## 1. When to Use / Khi nào kích hoạt
- Building B2B SaaS platforms where multiple organizations share application servers and database clusters.
- Hardening an existing single-tenant or naive WHERE tenant_id = ? codebase against IDOR and cross-tenant data leaks.
- Designing per-tenant rate limits, encryption, or noisy-neighbor isolation.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Derive tenant_id from verified credentials only: extract tenant identity from the verified JWT/session or subdomain-to-tenant lookup, never from an unverified request body or query param.
- Defense in depth at the database layer: enforce PostgreSQL Row-Level Security (RLS) so even a buggy query without a WHERE clause cannot return another tenant's rows.
- Tenant-scope every side channel: prefix Redis keys, S3 paths, search indexes, and background job payloads with tenant_id.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Tenancy Model** | Shared schema with RLS (most common), schema-per-tenant, or database-per-tenant for enterprise. |
| **Tenant Resolution** | JWT org_id claim, X-Tenant-ID validated against user memberships, or custom subdomain routing. |
| **Database Stack** | PostgreSQL 14+ with connection pooling (PgBouncer transaction pooling vs session pooling). |
| **Compliance Needs** | SOC2/HIPAA/GDPR isolation, per-tenant data residency, or customer-managed keys. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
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

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Always use SET LOCAL app.current_tenant_id inside a transaction block; never rely on session-level SET with pooled connections.
- Application runtime DB user must NEVER be a PostgreSQL superuser or table owner without FORCE ROW LEVEL SECURITY.
- Cross-tenant admin/support access must use a separate audited role and explicit break-glass logging.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Running the app as the postgres superuser, which silently bypasses all RLS policies.
- [!] Using session-level SET app.current_tenant_id with PgBouncer transaction mode, leaking Tenant A's context into Tenant B's pooled connection.
- [!] Accepting tenant_id from req.body without verifying the authenticated user belongs to that tenant.

### Verification Checklist
- [ ] Auth + tenant-membership middleware propagating verified tenant_id.
- [ ] PostgreSQL RLS policies with FORCE ROW LEVEL SECURITY and non-superuser app role.
- [ ] Tenant-scoped cache, queue, and storage key conventions.
- [ ] Automated cross-tenant isolation test suite passing.
