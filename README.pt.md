# dsh-locator

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [English](README.en.md) · [Español](README.es.md) · [हिन्दी](README.hi.md)

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` · Node `>=24.9.0 <25 || >=26.13.1` · Cross-platform local disk index (Windows / macOS / Linux)
<!-- automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **17,856** (2026-11-09 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-11-09:2026-12-21/dsh-locator); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

## Visão geral

`dsh-locator` oferece busca de arquivos e sessões em todo o disco em milissegundos para o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) usando seu próprio mecanismo de indexação Go embarcado (`indexd`). Não exige Everything nem `es.exe`, entregando um índice unificado de nomes de arquivo, busca de texto completo no conteúdo, busca de sessões DSH, superfície de ferramentas para Agentes e painel web sobreposto (`Ctrl+Shift+F`) no Windows, macOS e Linux.

- **Lembre o nome do arquivo, não a pasta**: consulte um índice local persistente de nomes e caminhos em vez de percorrer repetidamente workspaces com `glob` ou `grep`.
- **Lembre uma frase, não o arquivo ou a conversa**: a busca de texto completo no corpo dos arquivos e a pesquisa nos registros de sessões DSH compartilham as mesmas ferramentas e o mesmo envelope de resposta para abrir o arquivo ou voltar direto à conversa.
- **Autossuficiente e offline**: inclui binários pré-compilados do `indexd` para seis alvos SO/arquitetura e analisadores locais de documentos sem dependência de serviços externos.

![dsh-locator search flow](docs/assets/dsh-locator-flow-v5-light.svg)

## Início rápido

Instale via CLI do DSH no seu perfil Web:

```sh
dsh plugin --profile web add dsh-locator
```

Ou baixe um tarball de lançamento em [GitHub Releases](https://github.com/PerryLink/dsh-locator/releases) e instale offline:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Assim que o DSH Web iniciar, pressione `Ctrl+Shift+F` para abrir a sobreposição de busca ou peça a um Agente para localizar arquivos e trechos de sessão com `locator_find` e `locator_read`. Veja [docs/install.md](docs/install.md) para detalhes completos de instalação.

## Recursos principais

| Recurso | Descrição | Ponto de entrada |
|---|---|---|
| Busca de nome e caminho | Sintaxe de consulta estilo Everything (extensões, caminhos, regex, tamanho, mtime) com resposta em milissegundos | `locator_find` (`mode: 'name'` / `'auto'`) ou modo padrão do painel web |
| Busca de texto completo no conteúdo | Índice FTS local para código, Markdown, PDF, DOCX e documentos de texto (indexação preguiçosa ativada por padrão) | `locator_find` (`mode: 'body'` / `'auto'`) ou escopo **Content** do painel web |
| Busca de sessões DSH | Pesquise conversas anteriores do DSH com âncoras `sessionId` / `messageId` / `eventRef` | Mesmas ferramentas `locator_find` e `locator_read` |
| Leitura de precisão e citações | Leia intervalos de linhas específicos e gere referências canônicas de arquivo/sessão | `locator_read`, `locator_resolve`, `locator_cite` |
| Sobreposição web e busca na sessão | Painel global de busca `Ctrl+Shift+F` e barra de busca na sessão `Ctrl+F` | Slot `shell.overlay` do DSH Web |
| CLI independente e servidor MCP | Reutilize o mesmo índice local em scripts de terminal ou clientes MCP externos | `dsh-locator`, `dsh-locator-mcp` |

## Como funciona

`dsh-locator` combina um host de plugin TypeScript/Node com um daemon Go embarcado (`indexd`) compilado para `linux`, `win32` e `darwin` em `x64` e `arm64`. Na inicialização, o plugin inicia o binário `indexd` do host, constrói um índice persistente de nomes de arquivo e um índice preguiçoso de texto completo sob os diretórios configurados (`roots`), mantendo-os atualizados via observadores nativos do SO (`inotify` no Linux, `FSEvents` no macOS, observadores de diretórios e `USN` opcional no Windows).

![dsh-locator architecture](docs/assets/architecture.svg)

Todas as ferramentas de Agente e rotas HTTP de mesma origem falam o envelope unificado `apiVersion 2026-11`. Por padrão, apenas uma superfície compacta somente leitura é registrada para manter o orçamento de prompt residente em 4.408 B (portão de CI `<= 4,500 B`). Veja [docs/performance.md](docs/performance.md) para benchmarks e perfis de recursos.

## Comandos, ferramentas e interface

### Superfície de ferramentas de Agente (5 ferramentas de leitura por padrão)

| Ferramenta | Modo de carregamento | Finalidade |
|---|---|---|
| `locator_find` | Residente | Busca unificada de nomes de arquivo, conteúdo de arquivo e sessões DSH (`mode: 'auto' \| 'name' \| 'body'`) |
| `locator_read` | Residente | Lê trechos de arquivo ou excertos de sessão correspondentes por intervalo de linhas ou âncora |
| `locator_status` | Residente | Relata saúde do índice, raízes ativas, contagens de documentos e diagnósticos |
| `locator_resolve` | `deferLoading` | Resolve caminhos ou referências ambíguas em caminhos canônicos e metadados |
| `locator_cite` | `deferLoading` | Emite identificadores estruturados de citação para correspondências verificadas de arquivo ou sessão |

Ferramentas administrativas (`locator_admin`, `capability_search`, `capability_preflight`) não são registradas por padrão, a menos que `enableAdminTools: true` seja definido. Nomes de ferramentas legados (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`, etc.) não são registrados, a menos que `legacyTools: true` seja definido. Os esquemas completos estão documentados em [docs/agent.md](docs/agent.md).

### Web UI e rotas HTTP de mesma origem

- **Atalhos**: `Ctrl+Shift+F` abre a sobreposição global de busca (`shell.overlay`); `Ctrl+F` abre a barra de busca na sessão.
- **Rotas HTTP**: `POST /dsh-locator/v1/find`, `POST /dsh-locator/v1/read` e `POST /dsh-locator/v1/status` (somente arquivos; rotas legadas `/content*` estão obsoletas para remoção na versão `0.25.0`).

### Binários CLI e MCP

- `dsh-locator`: utilitário de linha de comando para busca e status.
- `dsh-locator-mcp`: servidor MCP local compatível com MCP `2025-11-25` (`--api=2026-11`); veja `examples/mcp/claude.json` e [docs/cli-mcp.md](docs/cli-mcp.md).

## Configuração

Configure opções comuns em `cordis.patch.yml` do DSH ou na interface de configurações do plugin (referência completa em [docs/config.md](docs/config.md)):

| Chave | Padrão | Descrição |
|---|---|---|
| `roots` | Diretório pessoal do usuário (`$HOME`) | Diretórios raiz a indexar |
| `contentIndex` | `true` | Ativar indexação local de texto completo do conteúdo |
| `contentLazy` | `true` | Construir índice de conteúdo sob demanda para manter inicialização rápida |
| `contentMaxTotalBytes` | `1600000000` | Limite total de bytes para o índice de conteúdo (~1,6 GB) |
| `contentMaxFiles` | `200000` | Número máximo de arquivos no índice de conteúdo |
| `contentMaxSessions` | `1000` | Número máximo de sessões DSH indexadas |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Regras de exclusão em três camadas; `notReadable` impõe uma barreira rígida de leitura retornando `scope-denied` |
| `stateDir` | Diretório de cache da plataforma | Armazenamento de índice e estado (`%LOCALAPPDATA%\dsh-locator` no Windows, `~/Library/Application Support/dsh-locator` no macOS, `~/.cache/dsh-locator` no Linux) |
| `resourcePreset` | `'balanced'` | Predefinição de uso de recursos |
| `windowsUsn` | `false` | Ativar aceleração por diário NTFS USN no Windows |
| `enableAdminTools` | `false` | Expor ferramentas administrativas e de pré-verificação aos Agentes |
| `legacyTools` | `false` | Registrar nomes de ferramentas de compatibilidade legados |

## Limites de segurança, permissões e limitações conhecidas

- **Índice local offline**: zero telemetria e zero uploads de arquivos; em sistemas POSIX, `stateDir` e os arquivos de estado usam permissões `0700` / `0600` por padrão.
- **Proteção de caminhos e symlinks**: operações de abertura e exibição verificam `realpath`, `O_NOFOLLOW` e identidade de inode/dispositivo, enquanto `notReadable` impõe uma barreira rígida `scope-denied` em todos os caminhos de leitura. Repassar um caminho ao abridor do SO mantém uma estreita janela TOCTOU.
- **Verificação opcional de atualidade de URL**: se `urlFreshness: true` for ativado manualmente, proteções SSRF integradas bloqueiam endereços privados, loopback, link-local e multicast, embora permaneça uma janela teórica de DNS rebinding; mantenha desativado em ambientes sensíveis.
- **Limitações conhecidas**: imagens não passam por OCR salvo se `ocrCommand` for configurado; montagens WSL em `/mnt/c` podem perder notificações de arquivo do lado do Windows; observadores no Linux são limitados por descritores `inotify`; builds de desenvolvimento no macOS com `CGO_ENABLED=0` recorrem ao `kqueue` (limite de 4.096 diretórios; builds de release compilam `FSEvents` com cgo no macOS).

## Compatibilidade

| Requisito | Faixa suportada |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Plataformas e arquiteturas | Windows / macOS / Linux (`x64` e `arm64`, binários `indexd` incluídos) |
| Gerenciador de pacotes (código-fonte) | `pnpm@12.16.1` |

Notas de atualização e migração estão documentadas em [docs/upgrade.md](docs/upgrade.md).

## Extensões e uso avançado

- **Integração MCP externa**: exponha seu índice de disco local para clientes MCP externos via `dsh-locator-mcp --api=2026-11`; veja [docs/cli-mcp.md](docs/cli-mcp.md).
- **Diagnósticos e avaliação**: execute `pnpm run doctor` para diagnóstico do ambiente ou `pnpm run eval:ai` para avaliar a qualidade de recuperação.
- **Ajuste de recursos**: ajuste `resourcePreset`, `contentMaxTotalBytes` e `notIndexed` para monorepos muito grandes ou máquinas com pouca RAM; veja [docs/performance.md](docs/performance.md).

## Perguntas frequentes

**Preciso instalar Everything ou `es.exe`?**
Não. `dsh-locator` traz seu próprio mecanismo Go multiplataforma (`indexd`) e funciona pronto para uso no Windows, macOS e Linux.

**Por que os Agentes veem apenas 5 ferramentas por padrão e onde está `locator_search`?**
Para manter o orçamento de prompt residente compacto e unificar o envelope de resposta, apenas 3 ferramentas de leitura residentes e 2 diferidas são registradas por padrão. Defina `legacyTools: true` se um fluxo existente ainda depender de nomes legados.

**Como diagnostico indexação travada ou limites de observadores?**
Inspecione `locator_status` ou execute `pnpm run doctor`, depois consulte [docs/troubleshooting.md](docs/troubleshooting.md) para orientações específicas de cada plataforma, como limites `inotify` no Linux ou observadores entre sistemas de arquivos no WSL.

## Ecossistema e interoperabilidade

`dsh-locator` faz parte da [família de plugins PerryLink DSH](https://github.com/PerryLink) e está listado em [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin). Combina naturalmente com plugins de ingestão documental, verificação de citações e PKM, cuidando da descoberta local rápida e extração de trechos antes da análise posterior.

## Desenvolvimento e licença

```sh
pnpm install
pnpm run check
```

`pnpm run check` executa checagem de tipos TypeScript, testes Vitest, verificação de esquemas de Agente, `pack-check`, `verify` (binários do motor e verificações de caminhos de privacidade) e validação limpa da compilação `lib`.

Licenciado sob [Apache-2.0](LICENSE).

<!-- automd:footer -->
Maintained independently by [PerryLink](https://github.com/PerryLink) under the Apache-2.0 license. Not an official DeepSeek product and carries no official endorsement or certification.
<!-- automd:footer -->
