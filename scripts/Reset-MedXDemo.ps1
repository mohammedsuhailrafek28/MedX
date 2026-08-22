param(
    [string]$Database = "medx-demo.sqlite3",
    [switch]$BackupOnly,
    [string]$RestoreFromBackup = ""
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Test-IsInsideDirectory([string]$Root, [string]$PathValue) {
    $rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd("\", "/") + [System.IO.Path]::DirectorySeparatorChar
    $pathFull = [System.IO.Path]::GetFullPath($PathValue)
    return $pathFull.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)
}

function Resolve-DemoDatabase([string]$Root, [string]$DatabaseValue) {
    $candidate = if ([System.IO.Path]::IsPathRooted($DatabaseValue)) { $DatabaseValue } else { Join-Path $Root $DatabaseValue }
    $resolved = [System.IO.Path]::GetFullPath($candidate)
    if ([System.IO.Path]::GetFileName($resolved) -ne "medx-demo.sqlite3") {
        throw "Reset target must be medx-demo.sqlite3. Refusing: $resolved"
    }
    if (-not (Test-IsInsideDirectory $Root $resolved)) {
        throw "Reset target must remain inside the repository. Refusing: $resolved"
    }
    if ((Test-Path -LiteralPath $resolved -PathType Container)) {
        throw "Reset target is a directory. Refusing: $resolved"
    }
    return $resolved
}

function Backup-Database([string]$DatabasePath, [string]$BackupDir) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $backup = Join-Path $BackupDir "medx-demo.sqlite3.$stamp.bak"
    if (Test-Path -LiteralPath $DatabasePath) {
        Copy-Item -LiteralPath $DatabasePath -Destination $backup -Force
    } else {
        New-Item -ItemType File -Path $backup -Force | Out-Null
    }
    return $backup
}

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$databasePath = Resolve-DemoDatabase $root $Database
$runtimeDir = Join-Path $root ".medx-runtime"
$backupDir = Join-Path $runtimeDir "backups"
$pidFile = Join-Path $runtimeDir "medx-demo-pids.json"

if (Test-Path -LiteralPath $pidFile) {
    throw "MedX demo appears to be running from the launcher. Run scripts/Stop-MedXDemo.ps1 before resetting the database."
}

$backupPath = Backup-Database $databasePath $backupDir
Write-Host "READY: backup created at $backupPath"

if ($BackupOnly) {
    Write-Host "READY: backup-only operation complete."
    return
}

if (-not [string]::IsNullOrWhiteSpace($RestoreFromBackup)) {
    $restorePath = [System.IO.Path]::GetFullPath($RestoreFromBackup)
    if (-not (Test-Path -LiteralPath $restorePath -PathType Leaf)) {
        throw "Restore backup does not exist: $restorePath"
    }
    if (-not (Test-IsInsideDirectory $backupDir $restorePath)) {
        throw "Restore backup must come from $backupDir. Refusing: $restorePath"
    }
    Copy-Item -LiteralPath $restorePath -Destination $databasePath -Force
    Write-Host "READY: restored database from $restorePath"
} else {
    if (Test-Path -LiteralPath $databasePath) {
        Remove-Item -LiteralPath $databasePath -Force
    }
    Write-Host "READY: removed only explicit demo database $databasePath"
}

$databaseUrlPath = $databasePath.Replace("\", "/")
$env:DATABASE_URL = "sqlite+aiosqlite:///$databaseUrlPath"
$env:ALEMBIC_DATABASE_URL = "sqlite:///$databaseUrlPath"
$env:NEXT_PUBLIC_MEDX_API_URL = "http://127.0.0.1:8000"

Set-Location $root
python scripts/prepare_medx_demo.py --database $databasePath --ensure-verified-proof
if ($LASTEXITCODE -ne 0) { throw "Demo preparation failed after reset." }
python scripts/verify_medx_demo.py
if ($LASTEXITCODE -ne 0) { throw "Demo verification failed after reset." }

Write-Host "READY: deterministic MedX demo database restored at $databasePath"
