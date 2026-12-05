param([switch]$Build)
$ErrorActionPreference='Stop'
$aegisRoot=Split-Path -Parent $PSScriptRoot
$aegisOrigin='http://127.0.0.1:59799'
try {
 $aegisHealth=Invoke-RestMethod -Uri ($aegisOrigin+'/api/v1/health') -TimeoutSec 2
 if($aegisHealth.database -eq 'ready') { Write-Host "AEGIS is already running at $aegisOrigin/"; exit 0 }
} catch {}
$aegisConfiguration=Get-Content -LiteralPath (Join-Path $aegisRoot '.venv/pyvenv.cfg')
$aegisHomeLine=$aegisConfiguration | Where-Object {$_ -match '^home = '} | Select-Object -First 1
$aegisPython=Join-Path ($aegisHomeLine -replace '^home = ','') 'python.exe'
if(!(Test-Path -LiteralPath $aegisPython)){throw 'Existing AEGIS Python runtime was not found.'}
$aegisArguments=@('scripts/dev_siege.py','--port','59799','--strict-port','--database','runtime/siege/final-hosted.sqlite3')
if($Build){$aegisArguments+='--build'}
$env:AEGIS_OPERATOR_PROVIDER='gemini'
$env:AEGIS_GEMINI_MODEL='gemini-3.5-flash-lite'
Push-Location -LiteralPath $aegisRoot
try { & $aegisPython @aegisArguments } finally { Pop-Location }
