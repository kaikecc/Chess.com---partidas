# Instruções do Projeto — Minhas Partidas (`com.kaikecc.chesspartidas`)

- Responda sempre em **Português do Brasil**.
- Ao alterar arquivos web na raiz (`Visualizar partidas.html`, `visual.css`, `*.js`, `pecas-neo/`, `engines/`), sincronize para o app Android usando `android-app\copiar-arquivos.ps1`.
- Nunca edite exclusivamente `android-app\app\src\main\assets\www\` sem atualizar os arquivos-fonte na raiz.
- Preserve o funcionamento offline (`noCompress += listOf("wasm", "js", "json", "png")`) e o fallback automático para Stockfish 17.1 Lite quando `engines/stockfish-19.0.2/` não tiver binários.
- Use a pipeline permanente em `qa/` para validar alterações (`python qa/run_validation.py --regression --report` ou `--all`).
- Em comandos ADB/emulador, use sempre `adb -s SERIAL` apenas em emuladores (`emulator-*`). Nunca toque em dispositivos físicos nem apague AVDs existentes.
- Nunca invente resultados de testes, métricas ou screenshots: classifique cada item estritamente como `PASS`, `FAIL`, `BLOCKED`, `NOT RUN` ou `N/A`.
- Não execute commits, pushes ou alterações de chaves de assinatura sem solicitação explícita.
