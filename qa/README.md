# Pipeline QA — Minhas Partidas

Pipeline permanente de diagnóstico, validação estática, inspeção de APK, testes de regressão, automação de emulador Android e relatórios para `com.kaikecc.chesspartidas`.

## Estrutura

- `config.json` — Caminhos do projeto, toolchain portátil (`JDK 17`, `Gradle 8.10.2`), emulador preferencial (`MinhasPartidas_API35`), baseline do Motorola Edge 40 e paleta do relatório.
- `run_validation.py` — CLI principal.
- `scripts/android_runner.py` — Diagnóstico de ambiente, gerenciamento seguro de emulador (`adb -s SERIAL`), instalação, ciclo de vida e coleta de `meminfo`/`logcat`.
- `scripts/report_generator.py` — Geração automática de `report.html`, `report.json`, `report.md`, `metrics.csv` e `environment.json`.
- `tests/unit/validate_static.py` — Validação estática, contratos de `stockfish-manager.js`, `engine-settings.js`, `redesign.js`, `visual.css`, `game-review-engine.js`, `AndroidManifest.xml`, `build.gradle.kts` e conteúdo offline do APK.
- `fixtures/chess_rules_fixture.pgn` — Partidas PGN determinísticas (roque curto/longo, en passant, promoção, xeque-mate, afogamento, material insuficiente, `%clk`).
- `reports/` — Relatórios gerados por execução (ignorados no Git).

## Uso

```powershell
# Diagnóstico rápido do ambiente
python qa/run_validation.py --diagnose-only

# Suíte estática, contratos, regressão e relatório (sem emulador/build)
python qa/run_validation.py --regression --report

# Build Gradle + relatório
python qa/run_validation.py --build --report

# Pipeline completa (diagnóstico + regressão + build + emulador + funcional + performance + relatório)
python qa/run_validation.py --all
```

## Segurança

- Sempre utiliza `adb -s SERIAL` e apenas emuladores (`emulator-*`).
- Nunca modifica dispositivos físicos, chaves de assinatura ou apaga AVDs existentes.
- Não faz commits nem pushes automáticos.
