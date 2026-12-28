# Minhas Partidas — Aplicativo Android (SDK)

Projeto Android nativo (Kotlin + AndroidX + `WebViewAssetLoader`) que empacota o visualizador de partidas localmente em `app/src/main/assets/www/` para rodar no celular **offline**.

## Recursos incluídos

- **Visual Material Design 3 (Dark)** (`visual.css`) com hierarquia tonal escura e destaque em verde (`#81B64C` / `#9AD45F`).
- **Sistema de abas** (`tabs.js`):
  - **Mobile e tablet (`≤ 900px`)**: barra de navegação inferior fixa com 4 abas (*Partida*, *Lances*, *Biblioteca* e *Estatísticas*). Ao tocar em uma partida na Biblioteca ou em um recorde/lance brilhante em Estatísticas, o app abre automaticamente a aba *Partida*.
  - **Desktop (`> 900px`)**: barra de abas superior alternando entre *Tabuleiro & Análise* (3 colunas lado a lado) e *Estatísticas* (painel em tela cheia).
- **Layout responsivo** adaptado para telas estreitas, tablets e desktops/notebooks médios.
- **Execução local offline**: usa `WebViewAssetLoader` em `https://appassets.androidplatform.net/assets/www/index.html` (HTTPS virtual), garantindo suporte a `Web Worker`, `Stockfish 17.1 Lite WASM` (`revisao-dados.js`), `IndexedDB`, `localStorage`, `three.min.js` e peças `pecas-neo/`.
- **Seletor nativo de arquivos** (`ACTION_OPEN_DOCUMENT`) integrado ao botão **Abrir arquivo JSON**.
- **Baixar partidas do Chess.com**: permissão `INTERNET` no `AndroidManifest.xml` para atualização quando houver conexão.
- **Área segura no Android (sem sobrepor a barra de hora/status)**: os *insets* (`systemBars`, `displayCutout` e `ime`) são aplicados no `FrameLayout` pai (`@+id/root`) em `activity_main.xml` e `MainActivity.kt`, evitando que a `WebView` suba por baixo da barra de hora, câmera/notch ou teclado.

## Requisitos e estrutura de ferramentas

| Componente | Caminho / Versão | Observação |
| :--- | :--- | :--- |
| **Android SDK** | `%LOCALAPPDATA%\Android\Sdk` (`android-35` / `build-tools 35.0.0`) | Instalado pelo Android Studio |
| **JDK** | `%LOCALAPPDATA%\chess-build-tools\jdk17` (Eclipse Temurin 17) | Recomendado no lugar do OpenJDK 25 embutido no Android Studio por compatibilidade com Gradle/AGP 8.7.3 |
| **Gradle** | `%LOCALAPPDATA%\chess-build-tools\gradle` (Gradle 8.10.2) | Baixado de forma portátil pelo script (sem exigir admin) |
| **Cache do Gradle** | `%USERPROFILE%\.gradle` | Armazena dependências já baixadas |

> O arquivo `local.properties` aponta para `C:\Users\kaike\AppData\Local\Android\Sdk`. Se o SDK estiver em outro local ou outro usuário do Windows, atualize esse caminho.

## Como gerar o APK pelo PowerShell (recomendado)

O script `gerar-apk.ps1` automatiza todo o processo: baixa JDK 17 e Gradle 8.10.2 caso ainda não existam em `%LOCALAPPDATA%\chess-build-tools`, sincroniza os arquivos web, atualiza o `local.properties`, compila o projeto e salva o APK final na raiz de `android-app`.

1. Abra o **PowerShell** no Windows (não precisa ser como administrador).
2. Execute:

```powershell
cd "C:\Users\kaike\Desktop\Chess.com---partidas\android-app"
powershell -ExecutionPolicy Bypass -File ".\gerar-apk.ps1"
```

3. Ao concluir, o arquivo estará pronto em:
   - **`android-app\MinhasPartidas.apk`** (cópia de `app\build\outputs\apk\debug\app-debug.apk`).

Se o JDK 17 e o Gradle já estiverem baixados em `%LOCALAPPDATA%\chess-build-tools`, o script pula o download e vai direto para a sincronização e compilação.

## Como gerar o APK ou rodar pelo Android Studio

1. Abra o **Android Studio**.
2. Clique em **File → Open** e selecione a pasta `C:\Users\kaike\Desktop\Chess.com---partidas\android-app`.
3. Aguarde o **Gradle Sync** concluir.
4. Caso necessário, configure o JDK do Gradle para **Java 17** em **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK**.
5. Escolha uma das opções:
   - **Instalar direto no celular via USB**: ative a *Depuração USB* nas *Opções do desenvolvedor* do celular, conecte o cabo e clique em **Run**.
   - **Gerar arquivo `.apk`**: vá em **Build → Build Bundle(s) / APK(s) → Build APK(s)**. O arquivo será gerado em `app\build\outputs\apk\debug\app-debug.apk`.

## Como instalar o APK no celular

1. Copie `android-app\MinhasPartidas.apk` para o celular (via cabo USB, WhatsApp, Drive, etc.).
2. Toque no arquivo no gerenciador de arquivos do Android.
3. Se solicitado, permita a instalação de apps dessa fonte (*Instalar apps desconhecidos*).
4. Conclua a instalação e abra **Minhas Partidas**.

## Como atualizar o app após editar o projeto web

Sempre que você alterar `Visualizar partidas.html`, `visual.css`, `tabs.js` ou qualquer outro `.js` / imagem em `pecas-neo/` na pasta principal do projeto:

1. Sincronize os arquivos para `app\src\main\assets\www\`:

```powershell
cd "C:\Users\kaike\Desktop\Chess.com---partidas\android-app"
powershell -ExecutionPolicy Bypass -File ".\copiar-arquivos.ps1"
```

2. Recompile o APK rodando `.\gerar-apk.ps1` (que já chama o `copiar-arquivos.ps1` automaticamente) ou pelo **Android Studio**.

### Arquivos sincronizados por `copiar-arquivos.ps1`

- `Visualizar partidas.html` → copiado como `index.html`
- `visual.css`
- `tabs.js`
- `atualizar.js`, `balanco.js`, `balanco-3d.js`, `estatisticas.js`
- `pecas-3d.js`, `relogio.js`, `revisao-background.js`, `revisao-integracao.js`
- `revisao-dados.js`, `three.min.js`
- Pasta `pecas-neo/`

## Solução de problemas comuns

- **`Failed to load native library 'native-platform.dll'`**: pode ocorrer se o Gradle for executado em um ambiente restrito/sandbox. Execute `gerar-apk.ps1` diretamente no seu PowerShell do Windows ou compile pelo Android Studio.
- **Erro de incompatibilidade do Java**: o OpenJDK 25 embutido em versões recentes do Android Studio é novo demais para o AGP 8.7.3. Use o **JDK 17** (já gerenciado pelo `gerar-apk.ps1`).
- **Mudanças visuais não aparecem no celular**: verifique se o APK foi recompilado após a última edição (`gerar-apk.ps1` garante que o `copiar-arquivos.ps1` rode antes da compilação).
