# Turns starting the server at Windows sign-in on or off.
#   on:  powershell -ExecutionPolicy Bypass -File autostart.ps1 on
#   off: powershell -ExecutionPolicy Bypass -File autostart.ps1 off
#
# It adds a shortcut to your Startup folder, so no admin rights are needed.
# You can also see and disable it in Task Manager > Startup apps.

param([ValidateSet('on', 'off')][string]$Mode = 'on')

$startup = [Environment]::GetFolderPath('Startup')
$link = Join-Path $startup 'Stock Insight server.lnk'

if ($Mode -eq 'off') {
    Remove-Item $link -ErrorAction SilentlyContinue
    Write-Host 'Autostart is off. The server will no longer start when you sign in.'
    exit 0
}

$script = Join-Path $PSScriptRoot 'start-server.ps1'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($link)
$shortcut.TargetPath = 'powershell.exe'
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.WindowStyle = 7  # start minimized
$shortcut.Description = 'Starts the Stock Insight server in the background'
$shortcut.Save()

Write-Host "Autostart is on. The server will start each time you sign in to Windows."
Write-Host "Shortcut: $link"
