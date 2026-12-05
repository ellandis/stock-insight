# Starts the Stock Insight server in the background, with no window.
# Output goes to server.log and server-error.log in this folder.

$here = $PSScriptRoot
$pidFile = Join-Path $here 'server.pid'

# Don't start a second copy if one is already running.
if (Test-Path $pidFile) {
    $oldId = Get-Content $pidFile -ErrorAction SilentlyContinue
    $old = if ($oldId) { Get-Process -Id $oldId -ErrorAction SilentlyContinue }
    if ($old -and $old.ProcessName -eq 'node') {
        Write-Host "Stock Insight is already running (process $oldId). Open http://localhost:4000"
        exit 0
    }
}

# Find node.exe: on the PATH, or in the default install folder.
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = Join-Path $env:ProgramFiles 'nodejs\node.exe' }
if (-not (Test-Path $node)) {
    Write-Error 'Could not find node.exe. Is Node.js installed?'
    exit 1
}

$proc = Start-Process -FilePath $node -ArgumentList 'src/index.js' -WorkingDirectory $here `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $here 'server.log') `
    -RedirectStandardError (Join-Path $here 'server-error.log')

$proc.Id | Set-Content $pidFile
Write-Host "Stock Insight started in the background (process $($proc.Id)). Open http://localhost:4000"
