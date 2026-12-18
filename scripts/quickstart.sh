#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="041"
SKILL_SLUG="api-multi-tenant-isolation"
REPO_URL="https://github.com/vbc-official/api-multi-tenant-isolation.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Tenancy Model" "Shared schema with RLS (most common), schema-per-tenant, or database-per-tenant for enterprise."
  printf '  - %s: %s\n' "Tenant Resolution" "JWT org_id claim, X-Tenant-ID validated against user memberships, or custom subdomain routing."
  printf '  - %s: %s\n' "Database Stack" "PostgreSQL 14+ with connection pooling (PgBouncer transaction pooling vs session pooling)."
  printf '  - %s: %s\n' "Compliance Needs" "SOC2/HIPAA/GDPR isolation, per-tenant data residency, or customer-managed keys."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Auth + tenant-membership middleware propagating verified tenant_id."
  printf '%s\n' "2. [ ] PostgreSQL RLS policies with FORCE ROW LEVEL SECURITY and non-superuser app role."
  printf '%s\n' "3. [ ] Tenant-scoped cache, queue, and storage key conventions."
  printf '%s\n' "4. [ ] Automated cross-tenant isolation test suite passing."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
