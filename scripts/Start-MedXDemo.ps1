param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 3000,
    [string]$Database = "medx-demo.sqlite3",
    [switch]$ReuseExistingDatabase
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Resolve-RepoRoot {
    return (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}

function Test-IsInsideDirectory([string]$Root, [string]$PathValue) {
    $rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd("\", "/") + [System.IO.Path]::DirectorySeparatorChar
    $pathFull = [System.IO.Path]::GetFullPath($PathValue)
    return $pathFull.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)
}

function Resolve-DatabasePath([string]$Root, [string]$DatabaseValue) {
    if ([string]::IsNullOrWhiteSpace($DatabaseValue)) {
        throw "Database path cannot be empty."
    }
    $candidate = if ([System.IO.Path]::IsPathRooted($DatabaseValue)) { $DatabaseValue } else { Join-Path $Root $DatabaseValue }
    $resolved = [System.IO.Path]::GetFullPath($candidate)
    if ([System.IO.Path]::GetFileName($resolved) -ne "medx-demo.sqlite3") {
        throw "Start-MedXDemo.ps1 only targets medx-demo.sqlite3. Refusing: $resolved"
    }
    if (-not (Test-IsInsideDirectory $Root $resolved)) {
        throw "Database path must remain inside the repository. Refusing: $resolved"
    }
    return $resolved
}

function Convert-ToFileUrlPath([string]$PathValue) {
    return $PathValue.Replace("\", "/")
}

function Test-CommandExists([string]$CommandName) {
    if (-not (Get-Command $CommandName -ErrorAction SilentlyContinue)) {
        throw "Required command is not available: $CommandName"
    }
}

function Assert-PortFree([int]$Port) {
    $listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        $process = Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue
        $name = if ($process) { $process.ProcessName } else { "unknown" }
        throw "Port $Port is already occupied by PID $($listener.OwningProcess) ($name). Stop only if it is a stale MedX process, or choose another port."
    }
}

function Invoke-NativeStep([string]$Label, [scriptblock]$Command) {
    Write-Host "==> $Label"
    & $Command
    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE"
    }
}

function Wait-HttpReady([string]$Url, [int]$TimeoutSeconds, [string]$Label) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    do {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 5
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) {
                return
            }
        } catch {
            Start-Sleep -Seconds 1
        }
    } while ((Get-Date) -lt $deadline)
    throw "$Label did not become ready at $Url within $TimeoutSeconds seconds."
}

$root = Resolve-RepoRoot
$databasePath = Resolve-DatabasePath $root $Database
$databaseUrlPath = Convert-ToFileUrlPath $databasePath
$runtimeDatabaseUrl = "sqlite+aiosqlite:///$databaseUrlPath"
$migrationDatabaseUrl = "sqlite:///$databaseUrlPath"
$frontendApiUrl = "http://127.0.0.1:$BackendPort"
$frontendUrl = "http://127.0.0.1:$FrontendPort/demo"
$runtimeDir = Join-Path $root ".medx-runtime"
$logDir = Join-Path $runtimeDir "logs"
$pidFile = Join-Path $runtimeDir "medx-demo-pids.json"

New-Item -ItemType Directory -Path $logDir -Force | Out-Null

Set-Location $root
Test-CommandExists "python"
Test-CommandExists "node"
Test-CommandExists "npm.cmd"
if (-not (Test-Path (Join-Path $root "node_modules"))) {
    throw "node_modules is missing. Install dependencies before running the offline demo launcher."
}

Assert-PortFree $BackendPort
Assert-PortFree $FrontendPort

$env:DATABASE_URL = $runtimeDatabaseUrl
$env:ALEMBIC_DATABASE_URL = $migrationDatabaseUrl
$env:NEXT_PUBLIC_MEDX_API_URL = $frontendApiUrl
$env:FRONTEND_ORIGIN = "http://127.0.0.1:$FrontendPort"

if ($ReuseExistingDatabase) {
    Invoke-NativeStep "Run Alembic migrations with synchronous demo URL" { python -m alembic upgrade head }
    Invoke-NativeStep "Prepare deterministic MedX demo database and verified proof" { python scripts/prepare_medx_demo.py --database $databasePath --ensure-verified-proof }
    Invoke-NativeStep "Run read-only MedX demo verification" { python scripts/verify_medx_demo.py }
} else {
    Invoke-NativeStep "Reset to deterministic MedX demo database and verified proof" {
        powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1 -Database $databasePath
    }
}

$backendLog = Join-Path $logDir "backend.log"
$backendErr = Join-Path $logDir "backend.err.log"
$frontendLog = Join-Path $logDir "frontend.log"
$frontendErr = Join-Path $logDir "frontend.err.log"

$backend = Start-Process -FilePath "python" -ArgumentList @("-m", "backend.app.run_server") -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput $backendLog -RedirectStandardError $backendErr
Wait-HttpReady "$frontendApiUrl/health" 90 "Backend"

$health = Invoke-RestMethod -Uri "$frontendApiUrl/health" -TimeoutSec 10
if ($health.database -ne "reachable") {
    throw "Backend health is up but database is not reachable."
}
if ($health.migration_revision -ne "0015_add_stage8_evidence_lineage") {
    throw "Unexpected migration revision: $($health.migration_revision)"
}

$frontend = Start-Process -FilePath "npm.cmd" -ArgumentList @("run", "dev", "--", "--hostname", "127.0.0.1", "--port", "$FrontendPort") -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput $frontendLog -RedirectStandardError $frontendErr
Wait-HttpReady $frontendUrl 120 "Frontend"

$pidPayload = [ordered]@{
    root = $root
    database = $databasePath
    runtime_database_url = $runtimeDatabaseUrl
    migration_database_url = $migrationDatabaseUrl
    backend_port = $BackendPort
    frontend_port = $FrontendPort
    frontend_url = $frontendUrl
    backend_pid = $backend.Id
    frontend_pid = $frontend.Id
    backend_log = $backendLog
    backend_error_log = $backendErr
    frontend_log = $frontendLog
    frontend_error_log = $frontendErr
    started_at = (Get-Date).ToString("o")
}
$pidPayload | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $pidFile -Encoding UTF8

Write-Host ""
Write-Host "READY: MedX demo is running"
Write-Host "URL: $frontendUrl"
Write-Host "Backend PID: $($backend.Id)"
Write-Host "Frontend PID: $($frontend.Id)"
Write-Host "PID file: $pidFile"
Write-Host "Logs: $logDir"
Write-Host "Safe stop command: powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1"
