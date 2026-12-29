# Executa as pendências locais da pipeline QA de Minhas Partidas
$ErrorActionPreference = 'Continue'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host '=== 1. Diagnóstico do ambiente ===' -ForegroundColor Cyan
python qa/run_validation.py --diagnose-only

Write-Host "`n=== 2. Suíte estática, regressão, inspeção do APK e relatório ===" -ForegroundColor Cyan
python qa/run_validation.py --regression --report

Write-Host "`n=== 3. Pipeline completa (Build Gradle + Emulador + Funcional + Performance + Relatório) ===" -ForegroundColor Cyan
python qa/run_validation.py --all --no-ide

Write-Host "`n=== Concluído! Confira a pasta mais recente em: qa\reports\ ===" -ForegroundColor Green
$latest = Get-ChildItem (Join-Path $PSScriptRoot 'reports') -Directory -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1
if ($latest) {
  Write-Host "Último relatório: $($latest.FullName)" -ForegroundColor Yellow
  $html = Join-Path $latest.FullName 'report.html'
  if (Test-Path $html) {
    Start-Process $html
  }
}
