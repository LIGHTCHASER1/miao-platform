param([Parameter(Mandatory)][ValidateSet("gpu", "ecs")][string] $Link)
$ErrorActionPreference = "Stop"
$targets = @{ gpu = "studio-gpu"; ecs = "studio-ecs" }
$targetFile = Join-Path $PSScriptRoot "ssh-targets.local.json"
if (Test-Path -LiteralPath $targetFile) {
    $targets = Get-Content -LiteralPath $targetFile -Raw | ConvertFrom-Json
}
$keepAlive = @("-NT", "-o", "BatchMode=yes", "-o", "ExitOnForwardFailure=yes", "-o", "ServerAliveInterval=20", "-o", "ServerAliveCountMax=3", "-o", "ConnectTimeout=10")
if ($Link -eq "gpu") {
    ssh.exe @keepAlive -L 127.0.0.1:18768:127.0.0.1:18768 $targets.gpu
} else {
    ssh.exe @keepAlive -L 127.0.0.1:18081:127.0.0.1:18081 $targets.ecs
}
exit $LASTEXITCODE
