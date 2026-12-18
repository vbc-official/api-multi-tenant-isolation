<#
.SYNOPSIS
PowerShell runner for standalone skill repository api-multi-tenant-isolation.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/api-multi-tenant-isolation'
)

$ErrorActionPreference = 'Stop'
$SkillId = '041'
$SkillSlug = 'api-multi-tenant-isolation'
$RepoUrl = 'https://github.com/vbc-official/api-multi-tenant-isolation.git'

$RequiredInputs = @(
    @{ Field = 'Tenancy Model'; Detail = 'Shared schema with RLS (most common), schema-per-tenant, or database-per-tenant for enterprise.' },
    @{ Field = 'Tenant Resolution'; Detail = 'JWT org_id claim, X-Tenant-ID validated against user memberships, or custom subdomain routing.' },
    @{ Field = 'Database Stack'; Detail = 'PostgreSQL 14+ with connection pooling (PgBouncer transaction pooling vs session pooling).' },
    @{ Field = 'Compliance Needs'; Detail = 'SOC2/HIPAA/GDPR isolation, per-tenant data residency, or customer-managed keys.' }
)
$Checklist = @(
    'Auth + tenant-membership middleware propagating verified tenant_id.',
    'PostgreSQL RLS policies with FORCE ROW LEVEL SECURITY and non-superuser app role.',
    'Tenant-scoped cache, queue, and storage key conventions.',
    'Automated cross-tenant isolation test suite passing.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Multi-Tenant SaaS Request Scoping and Tenant Data Isolation'
            Category = 'Backend & API Architecture'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
