$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $ProjectRoot
try {
    if (-not (Test-Path "$ProjectRoot\dist\index.html")) {
        Write-Host '==> Building dist/ first...'
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "Build failed ($LASTEXITCODE)" }
    }
    $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet' -and $_.IPAddress -notlike '169.*' } | Select-Object -First 1).IPAddress
    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "  轻弈游乐厅 · iPhone / Mac 局域网安装服务已启动!" -ForegroundColor Yellow
    Write-Host "  请确保手机/Mac 与电脑处于同一 Wi-Fi，用 Safari 打开:"
    if ($ip) {
        Write-Host "    http://$ip`:4173/" -ForegroundColor Cyan
    } else {
        Write-Host "    http://<本机局域网IP>:4173/" -ForegroundColor Cyan
    }
    Write-Host "  iPhone: 分享按钮 -> 添加到主屏幕 (加载一次后即可断网离线玩!)"
    Write-Host "  Mac:    Safari 文件 -> 添加到程序坞"
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host ""
    npx vite preview --host 0.0.0.0 --port 4173
} finally {
    Pop-Location
}
