# Stops the background Stock Insight server started by start-server.ps1.

$pidFile = Join-Path $PSScriptRoot 'server.pid'

if (-not (Test-Path $pidFile)) {
    Write-Host 'Stock Insight is not running (no server.pid file).'
    exit 0
}

$serverId = Get-Content $pidFile -ErrorAction SilentlyContinue
$proc = if ($serverId) { Get-Process -Id $serverId -ErrorAction SilentlyContinue }

if ($proc -and $proc.ProcessName -eq 'node') {
    Stop-Process -Id $serverId
    Write-Host "Stopped Stock Insight (process $serverId)."
} else {
    Write-Host 'Stock Insight was not running.'
}
Remove-Item $pidFile -ErrorAction SilentlyContinue
