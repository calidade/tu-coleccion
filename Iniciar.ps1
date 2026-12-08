param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCommand) { $nodeExe = $nodeCommand.Source } else {
    $runtime = Get-ChildItem -LiteralPath 'C:\Program Files\WindowsApps' -Directory -Filter 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    $nodeExe = if ($runtime) { Join-Path $runtime.FullName 'dependencies\node\bin\node.exe' } else { '' }
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) { throw 'Instala Node.js 24 o superior desde https://nodejs.org y vuelve a abrir Iniciar.cmd.' }
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules\express'))) { throw 'Primero ejecuta npm install en esta carpeta.' }
$ready = $false
try { $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/collections' -UseBasicParsing -TimeoutSec 2; $ready = $response.StatusCode -eq 200 } catch { }
if (-not $ready) {
    New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'data') -Force | Out-Null
    $serverPath = Join-Path $PSScriptRoot 'server.js'
    $serverProcess = Start-Process -FilePath $nodeExe -ArgumentList ('"' + $serverPath + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'server.log') -RedirectStandardError (Join-Path $PSScriptRoot 'server-error.log') -PassThru
    $serverProcess.Id | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'data\server.pid')
    for ($attempt=0; $attempt -lt 25; $attempt++) {
        Start-Sleep -Milliseconds 250
        try { $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/collections' -UseBasicParsing -TimeoutSec 1; if ($response.StatusCode -eq 200) { $ready=$true; break } } catch { }
    }
}
if (-not $ready) { throw 'El servidor no pudo arrancar. Revisa server-error.log.' }
if (-not $NoBrowser) { Start-Process 'http://localhost:3000' }
Write-Host 'tu-coleccion esta disponible en http://localhost:3000'

