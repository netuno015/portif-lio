$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$bundledNode = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$serverFile = Join-Path $projectRoot "js\server.js"

Set-Location $projectRoot

if (Test-Path $bundledNode) {
    & $bundledNode $serverFile
    exit $LASTEXITCODE
}

& node $serverFile
