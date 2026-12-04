$ErrorActionPreference = 'Stop'

$nacos = $env:NACOS_ADDR
if ([string]::IsNullOrWhiteSpace($nacos)) {
    $nacos = 'http://127.0.0.1:8848'
}

$configFile = Join-Path $PSScriptRoot '../config/rbac-practice.yaml'
$content = Get-Content -Raw -Encoding UTF8 -Path $configFile

Write-Host "Waiting for Nacos: $nacos"
for ($i = 0; $i -lt 30; $i++) {
    try {
        Invoke-RestMethod -Uri "$nacos/nacos/v1/console/health/readiness" -TimeoutSec 2 | Out-Null
        break
    } catch {
        if ($i -eq 29) {
            throw "Nacos is not ready in 60 seconds. Please run: docker compose up -d"
        }
        Start-Sleep -Seconds 2
    }
}

$body = @{
    dataId  = 'rbac-practice.yaml'
    group   = 'DEFAULT_GROUP'
    content = $content
    type    = 'yaml'
}

Invoke-RestMethod -Method Post -Uri "$nacos/nacos/v1/cs/configs" -Body $body -TimeoutSec 10 | Out-Null
Write-Host "Nacos config published: dataId=rbac-practice.yaml group=DEFAULT_GROUP"
