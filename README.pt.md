<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-light.svg" width="100%" alt="dsh-locator 0.24.8: busque por nome quando lembra do nome e por conteúdo quando lembra da frase; cinco ferramentas de leitura por padrão (locator_find, locator_read e locator_status residentes; locator_resolve e locator_cite com carregamento adiado) e ferramentas administrativas apenas com enableAdminTools: true">
</picture>

# 🔎 dsh-locator

Versão atual: `0.24.8`.

**Busque por nome quando lembra do nome e por conteúdo quando lembra da frase; depois abra o arquivo ou volte para a conversa.**

Busca de arquivos em todo o disco para o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) com **índice próprio**: sem instalar o Everything, sem `es.exe`, com as mesmas ferramentas e o mesmo painel no Windows, macOS e Linux.

Última verificação: DeepSeek Harness `dsh-v0.3.0-rc.4` (perfil Web ao vivo em Linux/WSL; checkout do DSH HEAD `9e7a0955`, rc.4 + commits do master; 2026-12-19).

[![npm version](https://img.shields.io/npm/v/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![npm downloads](https://img.shields.io/npm/dm/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![CI](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml/badge.svg)](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml)
[![version](https://img.shields.io/github/v/tag/PerryLink/dsh-locator?label=version)](https://github.com/PerryLink/dsh-locator/releases)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-brightgreen.svg)](#versão-e-compatibilidade)

[简体中文](README.md) · [English](README.en.md) · [Español](README.es.md) · [Português](README.pt.md) · [हिन्दी](README.hi.md)

```sh
# npm (0.23.x–0.24.6 nunca foram publicadas no npm; 0.24.8 é a primeira versão no npm depois da 0.22.3)
dsh plugin --profile web add dsh-locator@0.24.8

# ou o tarball do GitHub Release (os ativos da v0.24.6 estão substituídos)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.8/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

</div>

> Repositório oficial: [GitHub `PerryLink/dsh-locator`](https://github.com/PerryLink/dsh-locator); Gitee e GitCode são espelhos sincronizados e o GitHub é a fonte da verdade. Parte da [família de plugins DSH](https://github.com/PerryLink) (Apache-2.0) e listado no [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin).

Esta página é um resumo; a documentação completa está em inglês em `docs/` (instalação, configuração, contrato de agentes, CLI/MCP, desempenho e solução de problemas).

## De relance

| Capacidade | Como usar |
|---|---|
| Nome / caminho do arquivo | `locator_find` (`mode: 'name'` ou `'auto'`), ou o modo padrão do painel |
| Conteúdo dos arquivos | `locator_find` (`mode: 'body'`/`'auto'`), ou o escopo **Conteúdo** do painel |
| Mensagens de sessão DSH | As mesmas ferramentas; os resultados têm `sessionId`/`messageId`/`eventRef` e o painel volta à conversa |
| Símbolos de código | `locator_find` (`mode: 'symbol'`/`'auto'`); com `legacyTools: true`, também `locator_outline`/`locator_repo_map` |
| Acesso programático | HTTP somente leitura `/dsh-locator/v1/*`, CLI `dsh-locator` e `dsh-locator-mcp` |

O índice é local: sem chamadas de rede, sem telemetria, sem uploads; o plugin nunca modifica, move ou apaga arquivos indexados.

<a id="superfície-de-agentes"></a>
<a id="a-superfície-de-agentes-31-0232"></a>

## Superfície de agentes: 5 ferramentas de leitura por padrão

Por padrão são registradas cinco ferramentas de leitura: `locator_find`, `locator_read` e `locator_status` são declarações residentes; `locator_resolve` e `locator_cite` são registradas por padrão com carregamento adiado (`deferLoading`). `locator_admin` e `capability_*` só são registrados se o perfil ativar `enableAdminTools: true` (`locator_admin` permanece adiada).

| Ferramenta | Padrão | Residente / adiada | Função |
|---|---|---|---|
| `locator_find` | sim | residente | Entrada única de busca: `mode auto\|name\|body\|symbol`, `kinds[]`, `where{}`, `scope`, `cursor`, `detail`, `count`, `includeArchived`; `auto` funde nome/corpo/símbolos e deduplica |
| `locator_read` | sim | residente | Lê `ref` / `refs[]` / `path` como `meta`, `excerpt` ou `quote` |
| `locator_status` | sim | residente | Estado de índice/conteúdo; `brief` por padrão, com o aviso do motor |
| `locator_resolve` | sim | adiada (`deferLoading`) | Resolve uma referência de símbolo ou arquivo e retorna metadados, atualidade, permissões e status |
| `locator_cite` | sim | adiada (`deferLoading`) | Produz um envelope de citação para uma ou várias referências |
| `locator_admin` | não (`enableAdminTools: true`) | adiada (`deferLoading`) | `rebuild`, `reindex`, `export` |
| `capability_search` / `capability_preflight` | não (`enableAdminTools: true`) | — (registradas com a opção admin) | Adaptadores de descoberta de ferramentas e habilidades; não indexam arquivos |

- Um único envelope (`apiVersion 2026-11`) com 12 códigos de erro fechados, cursores opacos e orçamento por chamada.
- As ferramentas antigas de leitura (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`) **não são mais registradas** por padrão; voltam com `legacyTools: true` no perfil. `locator_resolve` e `locator_cite` não são antigas: são registradas por padrão, com carregamento adiado.
- As ferramentas administrativas (`locator_admin`, `capability_*` e as antigas `locator_rebuild`/`locator_reindex`/`locator_export`/`locator_explore`, que ainda exigem `legacyTools: true`) não são registradas por padrão; ative-as com `enableAdminTools: true` (`locator_admin` permanece adiada).
- Contrato completo: [docs/agent.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/agent.md).

## Instalação rápida

```sh
# npm (0.23.x–0.24.6 nunca foram publicadas no npm; 0.24.8 é a primeira versão no npm depois da 0.22.3)
dsh plugin --profile web add dsh-locator@0.24.8

# ou o tarball do GitHub Release (os ativos da v0.24.6 estão substituídos)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.8/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

- Fixe a versão exata no dia do lançamento: `@latest` pode resolver para a versão anterior com `minimumReleaseAge` ou um espelho npm atrasado; use `dsh-locator@0.24.8` no npm, ou o tarball `v0.24.8` acima quando estiver offline ou com um espelho atrasado.
- `0.23.x`–`0.24.6` nunca foram publicadas no npm; **`0.24.8` é a primeira versão no npm depois da `0.22.3`**. Os ativos do GitHub Release `v0.24.6`, publicado fora do fluxo de trabalho de release (seus motores de macOS eram fallbacks kqueue com `CGO_ENABLED=0`, não release-grade), são substituídos pelos ativos da `v0.24.8` construídos a partir da tag pelo fluxo de trabalho de release; o release `v0.24.6` é mantido e marcado como superseded.
- Outras formas (GitHub main, tarball do GitHub Release com `sha256sums.txt`, a partir do código-fonte) e a checklist de verificação estão em [docs/install.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/install.md).
- Depois de instalar em um perfil Web em execução, recarregue a página (`F5`). Perfis headless/TUI só recebem as ferramentas.
- Desinstalar não apaga o diretório de estado (é um cache): [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md#uninstall-residue).

## Primeira execução

| Plataforma | Diretório de estado padrão |
|---|---|
| Windows | `%LOCALAPPDATA%\dsh-locator` |
| macOS | `~/Library/Application Support/dsh-locator` |
| Linux | `$XDG_CACHE_HOME/dsh-locator` ou `~/.cache/dsh-locator` |

A busca responde durante o primeiro escaneamento (resultados parciais com `indexing: true`). O índice de conteúdo é preguiçoso: a primeira busca de conteúdo inicia a construção, que em um diretório pessoal grande leva cerca de **4–5 minutos** e pode ocupar **vários GB** (~3× o orçamento de corpos).

## Desempenho e recursos

Medição mais recente (0.21.1/0.22.x, 2026-11-21/22; 0.23.2 não altera os caminhos de consulta): snapshot de nomes de **35 MB** para 0,48 M de entradas; consultas de nome comuns **10,7 ms / 6,0 ms**; cobertura de conteúdo **99,9%**; `content.db` de **5,45 GB** para 1,74 GB de corpos. Declarações residentes (`locator_find`/`locator_read`/`locator_status`): **4.408 B** (limite de CI ≤4.500 B, que cobre apenas essas três; medição 0.23.0; 0.22: 4.136 B); `locator_resolve` e `locator_cite` são registradas por padrão com carregamento adiado e ficam fora desse orçamento; com `legacyTools: false` o total cai para cerca de **21 KB** (0.22: 54.764 B).

Tabelas, método e comandos de reprodução: [docs/performance.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/performance.md).

## Configuração essencial

```yaml
- id: dsh-locator
  name: dsh-locator
  config:
    roots: ['/home/me/Documents', '/home/me/notes']
    contentMaxTotalBytes: 2000000000
    legacyTools: false
    enableAdminTools: false
```

`roots`, `contentIndex`, `contentMaxTotalBytes`, `contentMaxFiles`, `notIndexed`/`notSearchable`/`notReadable`, `legacyTools`, `enableAdminTools` e `stateDir` são as chaves mais usadas; todas estão em [docs/config.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/config.md).

## Painel e solução de problemas

`Ctrl+Shift+F` abre o painel (rotas same-origin: `search`, `content`, `content/rebuild`, `combined`, `status`, `reveal`, `open`, `capabilities`, e as novas `/v1/find|read|status`). `Ctrl+F` abre a barra de busca dentro da conversa.

Os problemas mais comuns (perfil redefinido, bloqueio do executável no Windows ao atualizar, `@latest` antigo por `minimumReleaseAge`, resíduo do diretório de estado, primeira construção lenta) estão passo a passo em [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md) e [docs/upgrade.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/upgrade.md). Para um diagnóstico somente leitura execute `node scripts/doctor.mjs --print-restore` a partir do diretório do plugin: ele imprime comandos de recuperação e nunca altera o perfil; os últimos boots bem-sucedidos ficam em `stateDir/last-good-profile.json` (mais duas rotações).

## Limitações

- **Autorização de reveal/open e sua janela residual.** A autorização resolve raízes e alvo com `realpath`; o caminho de open usa ainda `O_NOFOLLOW` mais verificação de inode/dispositivo, e reveal volta a canonicalizar antes de lançar o processo. O gerenciador de arquivos/abridor padrão da plataforma continua resolvendo o caminho final por conta própria, deixando uma pequena janela residual sob substituição concorrente adversarial.
- **As verificações de atualidade de URL (apenas com `urlFreshness: true`) têm proteção SSRF.** O alvo e cada redirecionamento devem resolver apenas para endereços públicos; loopback/private/link-local/multicast/reservados são recusados por padrão (`url-blocked-address`). Ainda há uma janela teórica de DNS rebinding entre a verificação DNS e a resolução do fetch; mantenha a opção desligada em ambientes de alta sensibilidade.
- A busca de conteúdo cobre arquivos de texto, documentos extraídos (PDF/Word/Excel/PowerPoint/EPUB, ativados por padrão) e logs de sessão do DSH. **Imagens não são extraídas como texto** a menos que um comando OCR explícito seja configurado (`ocrCommand`), e PDFs sem camada de texto usam apenas esse hook.
- O orçamento de conteúdo é consumido pela recência do arquivo, não pela importância; arquivos além do limite não são pesquisáveis (`truncated` é true).
- O índice cobre as raízes configuradas; não é um driver de sistema de arquivos.
- O Linux inotify observa um descritor por diretório; um diretório pessoal com centenas de milhares de diretórios pode exceder o limite do kernel. O plugin informa o aviso e o snapshot continua utilizável.
- Gravações do WSL em `/mnt/c` podem não gerar notificações no Windows; reconstrua essas raízes explicitamente ou conte com a atualização mais lenta de raízes não observadas.
- Compartilhamentos de rede só são varridos se acessíveis como diretórios comuns; não há feed de mudanças específico para SMB.
- O conteúdo das sessões vem de logs locais; mensagens ainda não gravadas em disco não são pesquisáveis.
- Dois processos DSH compartilhando um `stateDir` são protegidos contra corrupção por um lock do motor, mas devem usar diretórios de estado separados.
- O macOS usa FSEvents nos binários publicados; uma build com `CGO_ENABLED=0` recorre ao kqueue, limitado a 4.096 diretórios.
- Regex de conteúdo **não** é executada intencionalmente sobre todo o corpus (a barra de busca na conversa suporta regex); o painel pausa o grupo de conteúdo em modo regex.

## Segurança e privacidade

- Índice local: sem rede, sem telemetria, sem uploads; nunca modifica os arquivos indexados.
- O diretório de estado é criado `0700` e os arquivos `0600` em POSIX (no Windows valem as ACLs do perfil).
- `notReadable` é uma barreira de leitura rígida: `locator_read`/`locator_resolve`/`locator_cite` respondem `scope-denied` sem devolver bytes.
- CLI e MCP são somente leitura por construção; `locator_admin` nunca é exposto via MCP.

## Versão e compatibilidade

- Node `^22.19.0 || >=24.9.0`; DSH `>=0.2.1-rc.2 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0` (veja `engines` em `package.json`).
- Registro de alterações: [CHANGELOG.md](CHANGELOG.md); as notas de atualização são mantidas em inglês e chinês no README principal.

## Licença

Apache-2.0.
