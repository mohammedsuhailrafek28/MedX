param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 3000,
    [string]$Database = "medx-demo.sqlite3"
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$checks = New-Object System.Collections.Generic.List[object]

function Add-Check([string]$Name, [bool]$Ready, [string]$Detail = "") {
    $script:checks.Add([ordered]@{ name = $Name; ready = $Ready; detail = $Detail }) | Out-Null
}

function Invoke-Api([string]$Path, [hashtable]$Headers = @{}) {
    return Invoke-RestMethod -Uri "http://127.0.0.1:$BackendPort$Path" -Headers $Headers -TimeoutSec 15
}

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$databasePath = [System.IO.Path]::GetFullPath((Join-Path $root $Database))
$databaseUrlPath = $databasePath.Replace("\", "/")
$env:DATABASE_URL = "sqlite+aiosqlite:///$databaseUrlPath"
$env:ALEMBIC_DATABASE_URL = "sqlite:///$databaseUrlPath"
$env:NEXT_PUBLIC_MEDX_API_URL = "http://127.0.0.1:$BackendPort"

Set-Location $root

try {
    Add-Check "SQLite database exists" (Test-Path -LiteralPath $databasePath) $databasePath
    $stream = [System.IO.File]::Open($databasePath, [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::ReadWrite)
    $stream.Close()
    Add-Check "SQLite database is writable" $true $databasePath

    $verify = & python scripts/verify_medx_demo.py 2>&1
    Add-Check "read-only demo verification reports READY" ($LASTEXITCODE -eq 0) (($verify | Select-Object -Last 1) -join "`n")

    $health = Invoke-Api "/health"
    Add-Check "backend health is successful" ($health.status -eq "ok") ($health | ConvertTo-Json -Compress)
    Add-Check "database is reachable" ($health.database -eq "reachable") ($health.database)
    Add-Check "migration is at head" ($health.migration_revision -eq "0015_add_stage8_evidence_lineage") ($health.migration_revision)

    $frontend = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$FrontendPort/demo" -TimeoutSec 15
    Add-Check "frontend is reachable" ($frontend.StatusCode -eq 200) "HTTP $($frontend.StatusCode)"

    $access = Invoke-Api "/api/v1/clinical/prototype-access"
    $users = @($access.hospitals | ForEach-Object { $_.users })
    $doctor = $users | Where-Object { $_.email -eq "anika.rao@medx-demo.local" } | Select-Object -First 1
    $admin = $users | Where-Object { $_.email -eq "federation.admin@medx-demo.local" } | Select-Object -First 1
    $roles = @($users | Select-Object -ExpandProperty role -Unique)
    Add-Check "required seeded hospitals and roles exist" (($access.hospitals.Count -ge 3) -and ($roles -contains "DOCTOR") -and ($roles -contains "PHARMACIST") -and ($roles -contains "FEDERATION_ADMIN")) "hospitals=$($access.hospitals.Count)"

    $doctorHeaders = @{ "X-Doctor-Id" = "$($doctor.id)" }
    $patients = Invoke-Api "/api/v1/clinical/patients" $doctorHeaders
    $meera = $patients | Where-Object { $_.name -eq "Meera Krishnan" } | Select-Object -First 1
    Add-Check "Meera Krishnan workflow is available" ($null -ne $meera) "patient_id=$($meera.id)"
    if ($meera) {
        $detail = Invoke-Api "/api/v1/clinical/patients/$($meera.id)" $doctorHeaders
        $hasClinicalContext = (
            $detail.name -eq "Meera Krishnan" -and
            @($detail.diagnoses).Count -gt 0 -and
            @($detail.relevant_labs).Count -gt 0 -and
            @($detail.active_medications).Count -gt 0 -and
            @($detail.existing_prescriptions).Count -gt 0
        )
        Add-Check "Meera clinical detail loads" $hasClinicalContext "diagnoses=$(@($detail.diagnoses).Count), labs=$(@($detail.relevant_labs).Count), prescriptions=$(@($detail.existing_prescriptions).Count)"
    }

    $adminHeaders = @{ "X-Federation-Admin-Id" = "$($admin.id)" }
    $lineage = Invoke-Api "/api/v1/federation/evidence-lineage?hospital_code=MEDX-CHN-001" $adminHeaders
    Add-Check "federation lineage is available" (@($lineage).Count -gt 0) "rows=$(@($lineage).Count)"

    $fedContext = Invoke-Api "/api/v1/federation/prototype-context" $adminHeaders
    Add-Check "federation prototype context is available" ($null -ne $fedContext) "loaded"

    $proofs = Invoke-Api "/api/v1/sentinel/proofs" $adminHeaders
    $proof = @($proofs) | Select-Object -First 1
    Add-Check "verified Sentinel proof is available" (($null -ne $proof) -and ($proof.verification_status -eq "VERIFIED")) "proof_id=$($proof.id)"
    $baselineFalseNegatives = [int]$proof.baseline_metrics.macro.false_negative_count
    $sentinelFalseNegatives = [int]$proof.sentinel_metrics.macro.false_negative_count
    Add-Check "saved proof has deterministic demo false-negative result" (($baselineFalseNegatives -eq 20) -and ($sentinelFalseNegatives -eq 12)) "FedAvg=$baselineFalseNegatives, Sentinel=$sentinelFalseNegatives"

    $renalAction = $proof.client_actions | Where-Object { $_.hospital_code -eq "MEDX-REN-002" } | Select-Object -First 1
    Add-Check "Hospital B proof and counterfactual prerequisites exist" (($renalAction.action -eq "QUARANTINE") -and ([int]$renalAction.effective_weight -eq 0)) "MEDX-REN-002=$($renalAction.action), weight=$($renalAction.effective_weight)"

    $frontendProbe = @'
const { chromium } = require(process.cwd() + '/node_modules/@playwright/test');
(async () => {
  const api = process.env.NEXT_PUBLIC_MEDX_API_URL;
  const frontend = process.env.MEDX_PREFLIGHT_FRONTEND_URL;
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const apiHits = [];
  const failures = [];
  page.on('response', (response) => {
    if (response.url().startsWith(api)) apiHits.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => failures.push(`${request.failure()?.errorText || 'failed'} ${request.url()}`));
  await page.goto(frontend, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(1000);
  await browser.close();
  if (!apiHits.length || failures.length) {
    console.error(JSON.stringify({ apiHits, failures }, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify({ apiHits: apiHits.length, failures: failures.length }));
})();
'@
    $env:MEDX_PREFLIGHT_FRONTEND_URL = "http://127.0.0.1:$FrontendPort/demo"
    $probeOutput = $frontendProbe | node
    Add-Check "frontend is targeting the correct backend" ($LASTEXITCODE -eq 0) (($probeOutput | Select-Object -Last 1) -join "")
} catch {
    Add-Check "preflight execution" $false $_.Exception.Message
}

$failed = @($checks | Where-Object { -not $_.ready })
foreach ($check in $checks) {
    $prefix = if ($check.ready) { "READY" } else { "NOT READY" }
    Write-Host "${prefix}: $($check.name) $($check.detail)"
}

if ($failed.Count -gt 0) {
    Write-Host "NOT READY: $($failed.Count) check(s) failed."
    exit 2
}

Write-Host "READY: MedX demo preflight completed successfully."
