# Copia os arquivos do projeto web para dentro do app Android (assets/www)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$dest = Join-Path $PSScriptRoot 'app\src\main\assets\www'

New-Item -ItemType Directory -Force -Path $dest | Out-Null

# HTML principal renomeado para index.html
Copy-Item -Force (Join-Path $root 'Visualizar partidas.html') (Join-Path $dest 'index.html')

# CSS e scripts necessários offline
$files = @(
  'visual.css',
  'atualizar.js',
  'balanco.js',
  'game-review-engine.js',
  'stockfish-manager.js',
  'revisao-integracao.js',
  'engine-settings.js',
  'interactive-analysis.js',
  'three.min.js',
  'pecas-3d.js',
  'balanco-3d.js',
  'relogio.js',
  'estatisticas.js',
  'revisao-background.js',
  'tabs.js',
  'redesign.js',
  'gestao-tempo.js',
  'revisao-dados.js'
)

foreach ($f in $files) {
  $src = Join-Path $root $f
  if (Test-Path $src) {
    Copy-Item -Force $src (Join-Path $dest $f)
  } else {
    Write-Warning "Arquivo não encontrado: $f"
  }
}

# Motores opcionais locais offline
$engSrc = Join-Path $root 'engines'
$engDest = Join-Path $dest 'engines'
if (Test-Path $engSrc) {
  Remove-Item -Recurse -Force $engDest -ErrorAction SilentlyContinue
  Copy-Item -Recurse -Force $engSrc $engDest
}

# Peças PNG offline
$pecasSrc = Join-Path $root 'pecas-neo'
$pecasDest = Join-Path $dest 'pecas-neo'
if (Test-Path $pecasSrc) {
  Remove-Item -Recurse -Force $pecasDest -ErrorAction SilentlyContinue
  Copy-Item -Recurse -Force $pecasSrc $pecasDest
}

Write-Host "Arquivos sincronizados com sucesso em: $dest"
