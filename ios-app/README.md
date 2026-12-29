# Minhas Partidas para iOS

Abra MinhasPartidas.xcodeproj no Xcode, escolha o esquema MinhasPartidas e um simulador de iPhone ou iPad com iOS 16 ou superior. Pressione ⌘R.

Para usar um aparelho físico, escolha sua equipe em Signing & Capabilities e ajuste o identificador do pacote se necessário.

Use “Baixar partidas” com o nome de usuário do Chess.com ou abra um arquivo JSON pelo seletor de arquivos. O download exige internet. A análise local usa o Stockfish 17.1 Lite incluído em revisao-dados.js.

Depois de alterar os arquivos web na raiz do repositório, execute `./ios-app/sincronizar.sh` antes de recompilar. A pasta www é copiada para o app com a estrutura de subpastas preservada.

## Deploy local no iPhone

Use o Mac com Xcode, Python 3 e Node.js. Conecte e desbloqueie o iPhone pareado com Modo de Desenvolvedor ativo. O Xcode deve estar conectado à conta da equipe de assinatura.

- **Instalar no iPhone.command** executa uma atualização por duplo clique.
- **Deploy contínuo.command** executa uma atualização ao iniciar e repete ao salvar alterações. A janela do Terminal deve permanecer aberta. Ctrl+C encerra. O destino fica fixo durante a sessão. Cada instalação bem-sucedida tenta reiniciar o app, portanto salve qualquer análise em andamento.

Na raiz do repositório, também é possível executar:

| Comando | Resultado |
| --- | --- |
| `python3 -u ios-app/deploy.py` | Valida, assina, instala e abre |
| `python3 -u ios-app/deploy.py --watch` | Monitora e atualiza o iPhone |
| `python3 -u ios-app/deploy.py --check --watch` | Valida e compila para simulador ao salvar, sem usar o iPhone |
| `python3 -u ios-app/deploy.py --build` | Compila e verifica a assinatura para o aparelho sem instalar |
| `python3 -u ios-app/deploy.py --force` | Reinstala mesmo se o pacote for idêntico |
| `python3 ios-app/test_deploy.py` | Testa sincronização e seleção do aparelho em ambiente isolado |

Se houver vários iPhones pareados, acrescente `--device UDID` com o identificador exibido. A pipeline ignora simuladores na seleção do aparelho físico.

Edite o HTML, CSS e JavaScript na raiz. A sincronização lê as referências locais de scripts e folhas de estilo do HTML, inclui as peças, licenças e revisao-dados.js e preserva www/ios.css. Recursos carregados dinamicamente precisam ser incluídos em sync() e snapshot() de deploy.py. Se remover uma referência, remova também a cópia obsoleta em www. Ao criar arquivos Swift, inclua-os no alvo pelo Xcode.

O monitor acompanha o HTML principal, JS e CSS da raiz, arquivos referenciados, peças, testes JS, Swift em ios-app, projeto, catálogo de ícones e CSS do iOS. Após uma falha, corrija e salve ou reinicie o comando. Os testes de regressão toleram apenas os bloqueios INT-04 (APK Android) e INT-05 (Stockfish 19 opcional). O app inclui o Stockfish 17.1 Lite.

O Xcode usa compilação incremental. A primeira instalação pela pipeline grava a identificação do pacote assinado por aparelho. Em execuções seguintes, um pacote igual é ignorado se o app ainda estiver instalado. Após instalar manualmente outra versão, use --force. O cache, o registro build.log e os dados locais do aparelho ficam em ios-app/.deploy, ignorado pelo Git. Relatórios de QA ficam em qa/reports.

Se a assinatura vencer, conecte o iPhone e execute novamente a pipeline com a conta ativa no Xcode. A opção --force apenas força a instalação, sem garantir renovação antecipada do perfil.
