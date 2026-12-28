$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ToolchainRoot = 'D:\android-toolchain'
$env:JAVA_HOME = "$ToolchainRoot\jdk-21"
$env:ANDROID_HOME = "$ToolchainRoot\android-sdk"
$env:ANDROID_SDK_ROOT = "$ToolchainRoot\android-sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
    throw "JDK 21 not found at $env:JAVA_HOME"
}
if (-not (Test-Path "$env:ANDROID_HOME\platforms\android-35")) {
    throw "Android SDK 35 not found at $env:ANDROID_HOME\platforms\android-35"
}

Push-Location $ProjectRoot
try {
    Write-Host '==> Building web bundle (npm run build)...'
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed ($LASTEXITCODE)" }

    Write-Host '==> Syncing Capacitor Android project...'
    npx cap sync android
    if ($LASTEXITCODE -ne 0) { throw "npx cap sync android failed ($LASTEXITCODE)" }

    Write-Host '==> Running Gradle assembleDebug...'
    Push-Location "$ProjectRoot\android"
    try {
        .\gradlew.bat assembleDebug --no-daemon
        if ($LASTEXITCODE -ne 0) { throw "gradlew assembleDebug failed ($LASTEXITCODE)" }
    } finally {
        Pop-Location
    }

    $SourceApk = "$ProjectRoot\android\app\build\outputs\apk\debug\app-debug.apk"
    $OutDir = "$ProjectRoot\dist-apk"
    $VersionLine = Select-String -Path "$ProjectRoot\android\app\build.gradle" -Pattern 'versionName\s+"([^"]+)"' | Select-Object -First 1
    if (-not $VersionLine) { throw "Missing Android versionName" }
    $Version = $VersionLine.Matches[0].Groups[1].Value
    $TargetApk = "$OutDir\羽趣乐园-$Version.apk"
    New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
    Copy-Item -Force -Path $SourceApk -Destination $TargetApk
    Copy-Item -LiteralPath $TargetApk -Destination "$OutDir\qingyi-$Version-debug.apk" -Force
    Copy-Item -LiteralPath $TargetApk -Destination "$OutDir\doudizhu-debug.apk" -Force

    $SizeMB = [math]::Round((Get-Item $TargetApk).Length / 1MB, 2)
    Write-Host "==> APK ready: $TargetApk ($SizeMB MB)"
} finally {
    Pop-Location
}
