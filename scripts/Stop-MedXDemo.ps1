param(
    [switch]$Quiet
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$pidFile = Join-Path $root ".medx-runtime\medx-demo-pids.json"

if (-not (Test-Path -LiteralPath $pidFile)) {
    if (-not $Quiet) { Write-Host "READY: no MedX demo PID file found." }
    return
}

$state = Get-Content -LiteralPath $pidFile -Raw | ConvertFrom-Json
if ($state.root -ne $root) {
    throw "PID file root does not match this repository. Refusing to stop processes."
}

function Get-ProcessTreeIds([int]$RootPid) {
    $all = Get-CimInstance Win32_Process
    $ids = New-Object System.Collections.Generic.List[int]
    $queue = New-Object System.Collections.Generic.Queue[int]
    $queue.Enqueue($RootPid)
    while ($queue.Count -gt 0) {
        $current = $queue.Dequeue()
        if (-not $ids.Contains($current)) {
            $ids.Add($current)
            $children = $all | Where-Object { $_.ParentProcessId -eq $current }
            foreach ($child in $children) {
                $queue.Enqueue([int]$child.ProcessId)
            }
        }
    }
    return @($ids)
}

function Stop-OwnedTree([int]$ProcessId, [string]$Marker) {
    $rootProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction SilentlyContinue
    if (-not $rootProcess) {
        if (-not $Quiet) { Write-Host "READY: PID $ProcessId is already stopped." }
        return
    }
    $commandLine = [string]$rootProcess.CommandLine
    if ($commandLine -notlike "*$Marker*" -and $commandLine -notlike "*$root*") {
        throw "PID $ProcessId does not look like a launcher-owned MedX process. Refusing to stop it."
    }
    $treeIds = Get-ProcessTreeIds $ProcessId | Sort-Object -Descending
    foreach ($id in $treeIds) {
        $process = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($process) {
            Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
            if (-not $Quiet) { Write-Host "READY: stopped PID $id ($($process.ProcessName))." }
        }
    }
}

Stop-OwnedTree ([int]$state.frontend_pid) "npm"
Stop-OwnedTree ([int]$state.backend_pid) "backend.app.run_server"

Remove-Item -LiteralPath $pidFile -Force
if (-not $Quiet) {
    Write-Host "READY: MedX demo launcher-owned processes stopped."
}
