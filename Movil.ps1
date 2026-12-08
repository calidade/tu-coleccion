$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCommand) { $nodeExe=$nodeCommand.Source } else {
    $runtime=Get-ChildItem -LiteralPath 'C:\Program Files\WindowsApps' -Directory -Filter 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    $nodeExe=if($runtime){Join-Path $runtime.FullName 'dependencies\node\bin\node.exe'}else{''}
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) { throw 'Instala Node.js 24 o superior.' }
$env:PORT='3001'
Write-Host 'Desde el movil, conectado a la misma Wi-Fi, abre una de estas direcciones:'
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { Write-Host ('http://' + $_.IPAddress + ':3001') }
Write-Host 'El servidor indicara la contrasena de acceso. Cierra esta ventana para detener el modo movil.'
& $nodeExe (Join-Path $PSScriptRoot 'server.js') --lan
