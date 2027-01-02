# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | Português | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (compatível com `0.4.1-alpha.1` modo PTC padrão) · Node `^24.22.3 || >=26.13.1` · Índice local multiplataforma em todo o disco (Windows / macOS / Linux)

## Visão geral

`dsh-locator` é um mecanismo local multiplataforma de busca em milissegundos para arquivos e sessões no DeepSeek Harness. Traz seu próprio daemon de indexação em Go (`indexd`), dispensando Everything ou `es.exe`, oferecendo busca por nome, busca textual completa, histórico de sessões DSH, ferramentas somente leitura para agentes e painel Web (`Ctrl+Shift+F`) no Windows, macOS e Linux.

- **Lembra o nome, não a pasta**: Encontra arquivos imediatamente via índice local persistente.
- **Lembra a frase, não a origem**: Texto completo e sessões DSH usam o mesmo conjunto de ferramentas e envelopes.
- **100% offline, zero dependências externas**: Inclui binários `indexd` para 6 plataformas e mantém todo o índice localmente.

![Fluxo de busca do dsh-locator](docs/assets/dsh-locator-flow-v5-light.svg)

## Início rápido

Instale via DSH CLI no seu perfil Web:

```sh
dsh plugin --profile web add dsh-locator
```

Ou instale offline a partir de um pacote `.tgz`:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Após iniciar o DSH Web, pressione `Ctrl+Shift+F` ou chame `locator_find` no chat. Veja [docs/install.md](docs/install.md) para detalhes.

## Recursos principais

| Recurso | Descrição | Entrada |
| --- | --- | --- |
| Busca por nome e caminho | Sintaxe estilo Everything (extensão, caminho, regex, tamanho, data) | `locator_find` ou painel Web |
| Busca de texto completo | Índice FTS local para código, Markdown, PDF e DOCX (indexação lazy padrão) | `locator_find` (`mode: 'body'`) |
| Busca em sessões DSH | Consulta históricos locais com `sessionId` / `messageId` / `eventRef` | `locator_find`, `locator_read` |
| Leitura exata e citações | Lê trechos por linha e gera referências estáveis | `locator_read`, `locator_resolve`, `locator_cite` |
| Painel Web e busca na página | Sobreposição `Ctrl+Shift+F` e busca na sessão `Ctrl+F` | DSH Web `shell.overlay` |
| CLI e servidor MCP | Reaproveita o mesmo índice no terminal ou em clientes MCP externos | `dsh-locator`, `dsh-locator-mcp` |

## Como funciona

`dsh-locator` combina uma camada TypeScript/Node ao motor Go pré-compilado `indexd` (`linux/win32/darwin` × `x64/arm64`). Ao iniciar, sobe o `indexd` sob demanda, indexa `roots` e atualiza incrementalmente via observadores nativos (`inotify`, `FSEvents`, monitor Windows e `USN` opcional).

![Arquitetura do dsh-locator](docs/assets/architecture.svg)

Todas as ferramentas e rotas HTTP usam o envelope `apiVersion 2026-11`. Veja [docs/performance.md](docs/performance.md) para benchmarks.

## Comandos, ferramentas e interface

- **Ferramentas permanentes somente leitura**: `locator_find`, `locator_read`, `locator_status`.
- **Ferramentas sob demanda**: `locator_resolve`, `locator_cite`.
- **Ferramentas opcionais de administração e legado**: `enableAdminTools: true` e `legacyTools: true` ([docs/agent.md](docs/agent.md)).
- **Atalhos e rotas Web**: `Ctrl+Shift+F`, `Ctrl+F`; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI e MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).

## Configuração

Chaves comuns (referência completa em [docs/config.md](docs/config.md)):

| Chave | Padrão | Descrição |
| --- | --- | --- |
| `roots` | `$HOME` | Diretórios raiz incluídos no índice |
| `contentIndex` | `true` | Ativa a indexação de texto completo |
| `contentLazy` | `true` | Constrói o índice de conteúdo sob demanda |
| `contentMaxTotalBytes` | `1600000000` | Limite total de bytes do índice de conteúdo (~1,6 GB) |
| `contentMaxFiles` | `200000` | Máximo de arquivos no índice de conteúdo |
| `contentMaxSessions` | `1000` | Máximo de sessões DSH indexadas |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Isolamento em 3 níveis; `notReadable` força `scope-denied` |
| `stateDir` | Cache da plataforma | Diretório local de índices e estado |
| `resourcePreset` | `'balanced'` | Predefinição de uso de recursos |
| `windowsUsn` | `false` | Ativa aceleração NTFS USN no Windows |
| `enableAdminTools` | `false` | Registra ferramentas administrativas |
| `legacyTools` | `false` | Registra nomes de ferramentas legadas |

## Limites de segurança, permissões e limitações conhecidas

- **Índice local offline**: Sem envio de arquivos nem telemetria; permissões `0700` / `0600` no POSIX para `stateDir`.
- **Proteção de caminhos e symlinks**: `realpath`, `O_NOFOLLOW` e verificação de inode/dispositivo; `notReadable` retorna `scope-denied`.
- **Verificação opcional de URLs**: Desativada por padrão; inclui proteção SSRF quando ativada.
- **Limitações conhecidas**: Sem OCR de imagens por padrão; WSL `/mnt/c` pode perder eventos; Linux sujeito a cotas `inotify`.

## Compatibilidade

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (inclui `0.4.1-alpha.1` PTC).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **SO e arquitetura**: Windows / macOS / Linux (`x64` e `arm64`, com `indexd` embutido).
- Notas de atualização em [docs/upgrade.md](docs/upgrade.md).

## Extensões e uso avançado

- Compartilhe o índice com clientes MCP via `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).
- Execute `pnpm run doctor` para diagnóstico e `pnpm run eval:ai` para avaliação de busca.
- Ajuste `resourcePreset`, `contentMaxTotalBytes` e `notIndexed` para grandes repositórios ([docs/performance.md](docs/performance.md)).

## FAQ

- **Preciso instalar Everything ou `es.exe`?** Não, o motor Go multiplataforma `indexd` já vem integrado.
- **Por que apenas 5 ferramentas aparecem por padrão?** Para manter o orçamento de contexto enxuto; ative `legacyTools: true` se precisar dos nomes antigos.
- **Como investigar falhas de monitoramento ou cota?** Rode `locator_status` ou `pnpm run doctor` e consulte [docs/troubleshooting.md](docs/troubleshooting.md).

## Ecossistema e interoperabilidade

Parte do ecossistema PerryLink para DSH, complementando plugins de extração documental, verificação de citações e bases de conhecimento.

## Desenvolvimento e licença

```sh
pnpm install
pnpm run check
```

Licenciado sob [Apache-2.0](LICENSE). Plugin comunitário, sem afiliação com a DeepSeek.
