param([switch]$NoBrowser)
$ErrorActionPreference = "Stop"
$baseUrl = "http://127.0.0.1:18081/"
function Test-StudioReady {
    try {
        $result = curl.exe --silent --fail --max-time 6 --noproxy "*" ($baseUrl+"api/health")
        if ($LASTEXITCODE -ne 0) { return $false }
        $status = $result | ConvertFrom-Json
        return ($status.online -and $status.storage -and $status.provider -eq "DeepSeek")
    } catch { return $false }
}
function Start-StudioTunnel([string]$name, [int]$port) {
    if (Get-NetTCPConnection -LocalPort $port -LocalAddress 127.0.0.1 -State Listen -ErrorAction SilentlyContinue) { return }
    $arguments = '-NoProfile -File "' + (Join-Path $PSScriptRoot "connect.ps1") + '" -Link ' + $name
    Start-Process -FilePath powershell.exe -ArgumentList $arguments -WindowStyle Hidden
    Write-Output "Starting $name tunnel on port $port"
}
if (-not (Test-StudioReady)) {
    Start-StudioTunnel "ecs" 18081
    for ($attempt=0; $attempt -lt 10; $attempt++) {
        Start-Sleep -Seconds 2
        if (Test-StudioReady) { break }
    }
    if ($attempt -ge 10) { throw "Pi Studio unavailable. Check ECS SSH and DeepSeek API connectivity. See README.md." }
}
Write-Output "Pi Studio ready at $baseUrl"
if (-not $NoBrowser) { Start-Process $baseUrl }
