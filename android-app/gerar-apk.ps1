# Script automático para baixar JDK 17 + Gradle 8.10.2 (portáteis, sem admin) e gerar o APK
$ErrorActionPreference = 'Stop'

$projectDir = $PSScriptRoot
$toolsDir = Join-Path $env:LOCALAPPDATA 'chess-build-tools'
$sdkDir = 'C:\Users\kaike\AppData\Local\Android\Sdk'

New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

# 1. Verifica/baixa JDK 17 (Eclipse Temurin)
$jdkDir = Join-Path $toolsDir 'jdk17'
if (-not (Test-Path $jdkDir)) {
  $jdkZip = Join-Path $toolsDir 'jdk17.zip'
  Write-Host 'Baixando JDK 17 (Eclipse Temurin)...' -ForegroundColor Cyan
  Invoke-WebRequest -Uri 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse' -OutFile $jdkZip -UseBasicParsing
  Write-Host 'Extraindo JDK 17...' -ForegroundColor Cyan
  Expand-Archive -Path $jdkZip -DestinationPath $jdkDir -Force
  Remove-Item -Force $jdkZip -ErrorAction SilentlyContinue
}
$javaHome = (Get-ChildItem $jdkDir -Directory | Select-Object -First 1).FullName

# 2. Verifica/baixa Gradle 8.10.2
$gradleDir = Join-Path $toolsDir 'gradle'
if (-not (Test-Path $gradleDir)) {
  $gradleZip = Join-Path $toolsDir 'gradle.zip'
  Write-Host 'Baixando Gradle 8.10.2...' -ForegroundColor Cyan
  Invoke-WebRequest -Uri 'https://services.gradle.org/distributions/gradle-8.10.2-bin.zip' -OutFile $gradleZip -UseBasicParsing
  Write-Host 'Extraindo Gradle 8.10.2...' -ForegroundColor Cyan
  Expand-Archive -Path $gradleZip -DestinationPath $gradleDir -Force
  Remove-Item -Force $gradleZip -ErrorAction SilentlyContinue
}
$gradleHome = (Get-ChildItem $gradleDir -Directory | Select-Object -First 1).FullName

# 3. Configura variáveis de ambiente apenas nesta sessão
$env:JAVA_HOME = $javaHome
$env:ANDROID_HOME = $sdkDir
$env:ANDROID_SDK_ROOT = $sdkDir
$env:PATH = "$javaHome\bin;$gradleHome\bin;$env:PATH"

Write-Host "JAVA_HOME   = $env:JAVA_HOME"
Write-Host "GRADLE_HOME = $gradleHome"
Write-Host "ANDROID_HOME= $env:ANDROID_HOME"

# 4. Garante que os arquivos web mais recentes estão nos assets do app
Write-Host "`nSincronizando arquivos web..." -ForegroundColor Cyan
& (Join-Path $projectDir 'copiar-arquivos.ps1')

# 5. Garante local.properties
$sdkEscaped = $sdkDir -replace '\\', '\\' -replace ':', '\:'
Set-Content -Path (Join-Path $projectDir 'local.properties') -Value "sdk.dir=$sdkEscaped" -Encoding ASCII

# 6. Compila o APK debug
Write-Host "`nCompilando APK (pode demorar alguns minutos na primeira vez)..." -ForegroundColor Cyan
Push-Location $projectDir
try {
  & (Join-Path $gradleHome 'bin\gradle.bat') --no-daemon assembleDebug
} finally {
  Pop-Location
}

$apkSource = Join-Path $projectDir 'app\build\outputs\apk\debug\app-debug.apk'
if (Test-Path $apkSource) {
  $apkDest = Join-Path $projectDir 'MinhasPartidas.apk'
  Copy-Item -Force $apkSource $apkDest
  Write-Host "`nAPK gerado com sucesso!" -ForegroundColor Green
  Write-Host "Arquivo: $apkDest" -ForegroundColor Green
  Start-Process explorer.exe "/select,`"$apkDest`""
} else {
  Write-Error "Não foi possível localizar o APK em: $apkSource"
}
