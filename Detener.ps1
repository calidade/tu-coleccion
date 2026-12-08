$ErrorActionPreference = 'Stop'
$pidFile = Join-Path $PSScriptRoot 'data\server.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host 'No hay un servidor iniciado desde Iniciar.cmd.'; exit }
$serverPid = [int](Get-Content -LiteralPath $pidFile)
$serverProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $serverPid"
$expectedPath = Join-Path $PSScriptRoot 'server.js'
if ($serverProcess -and $serverProcess.Name -eq 'node.exe' -and $serverProcess.CommandLine.Contains($expectedPath)) {
    Stop-Process -Id $serverPid
    Write-Host 'tu-coleccion detenido.'
} elseif ($serverProcess) { throw 'El identificador corresponde a otro proceso. No se ha detenido.' }
Remove-Item -LiteralPath $pidFile
