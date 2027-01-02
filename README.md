# dsh-locator

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

简体中文 | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（兼容 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · 跨平台全盘本地索引（Windows / macOS / Linux）
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**17,856**（2026-11-09 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-11-09:2026-12-21/dsh-locator)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

## 简介

`dsh-locator` 是面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的跨平台全盘毫秒级文件与会话检索引擎插件。它自带独立的本地 Go 索引守护进程（`indexd`），无需安装 Everything 或 `es.exe`，即可在 Windows、macOS 与 Linux 上提供统一的文件名搜索、正文全文搜索、DSH 历史会话检索、Agent 工具组以及 Web 快捷键搜索面板（`Ctrl+Shift+F`）。

- **记得名字不记得目录**：通过自建全盘文件名与路径索引直接命中，避免 `glob` / `grep` 逐次遍历工作区。
- **记得原话不记得出处**：正文索引与 DSH 会话日志检索共用同一套工具与返回信封，命中后可直接打开文件或跳转回对应对话。
- **零外部依赖、全离线运行**：内置 6 个平台的 `indexd` 二进制与多格式正文解析器，索引与缓存均保留在本地用户目录。

![dsh-locator 检索流程](docs/assets/dsh-locator-flow-v5-light.svg)

## 快速上手

通过 DSH CLI 安装并加载到 Web 配置：

```sh
dsh plugin --profile web add dsh-locator
```

也可从 [GitHub Releases](https://github.com/PerryLink/dsh-locator/releases) 下载对应版本的 `.tgz` 安装包后离线安装：

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

启动 DSH Web 后，按 `Ctrl+Shift+F` 打开全盘搜索面板，或在对话中发一条只读验活指令（例如：“用 `locator_find` 找最近修改过的 `README.md` 文件”）。文件名索引启动即用，正文全文 FTS 索引默认按需懒建立；完整安装与离线包说明见 [docs/install.md](docs/install.md)。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

| 能力维度 | 说明 | 入口 |
|---|---|---|
| 文件名与路径检索 | 类 Everything 查询语法（后缀、路径、正则、大小、修改时间），毫秒级返回 | `locator_find`（`mode: 'name'` / `'auto'`）或 Web 面板默认模式 |
| 文件正文全文检索 | 本地 FTS 正文索引，支持代码、Markdown、PDF、DOCX 等常见文档（默认启用懒建索引） | `locator_find`（`mode: 'body'` / `'auto'`）或面板 **Content** 范围 |
| DSH 历史会话检索 | 检索本地 DSH 会话记录，结果附带 `sessionId` / `messageId` / `eventRef` 便于溯源 | 同一套 `locator_find` 与 `locator_read` 工具 |
| 精确片段读取与引用 | 按行号或偏移读取命中上下文，生成稳定文件引用与定位句柄 | `locator_read`、`locator_resolve`、`locator_cite` |
| Web 搜索面板与页内查找 | 全局 `Ctrl+Shift+F` 浮层检索与 `Ctrl+F` 会话内快速查找 | DSH Web `shell.overlay` 面板 |
| 独立 CLI 与 MCP 服务 | 支持脱离 DSH 单独在终端或外部 MCP 客户端中复用同一本地索引 | `dsh-locator`、`dsh-locator-mcp` |

## 工作原理

`dsh-locator` 由 TypeScript/Node 插件壳层与预编译的 Go 本地引擎 `indexd`（覆盖 `linux/win32/darwin` × `x64/arm64` 六个平台）组成。插件启动后按需拉起本机 `indexd`，对配置的 `roots` 目录建立持久化文件名索引与懒加载正文索引，并通过平台原生文件监听机制（Linux `inotify`、macOS `FSEvents`、Windows 目录监听及可选 `USN`）保持增量更新。

![dsh-locator 架构图](docs/assets/architecture.svg)

所有工具调用与同源 HTTP 接口统一使用 `apiVersion 2026-11` 信封格式，默认仅向 Agent 暴露最小只读面以控制上下文提示预算（3 个常驻读工具总提示体积 4,408 B，CI 门禁上限 4,500 B）。性能基准与资源占用说明见 [docs/performance.md](docs/performance.md)。

## 命令、工具与界面

### Agent 工具面（默认 5 个只读工具）

| 工具名 | 加载方式 | 用途 |
|---|---|---|
| `locator_find` | 常驻 | 统一文件名、正文与 DSH 会话检索（支持 `mode: 'auto' \| 'name' \| 'body'`） |
| `locator_read` | 常驻 | 按行范围或命中锚点读取文件内容与会话片段 |
| `locator_status` | 常驻 | 查看索引状态、覆盖根目录、索引体量与健康诊断 |
| `locator_resolve` | 按需延迟加载（`deferLoading`） | 解析相对路径、符号或模糊引用为规范路径与元数据 |
| `locator_cite` | 按需延迟加载（`deferLoading`） | 为已核验的文件或会话片段生成结构化定位引用 |

管理类工具（`locator_admin`、`capability_search`、`capability_preflight`）默认**不注册**，仅在显式开启 `enableAdminTools: true` 时启用；旧版兼容工具（`locator_search`、`locator_outline`、`locator_symbol`、`locator_repo_map` 等）默认**不注册**，仅在开启 `legacyTools: true` 时启用。详细工具 Schema 见 [docs/agent.md](docs/agent.md)。

### Web 界面与同源 HTTP 路由

- **Web 快捷键**：`Ctrl+Shift+F` 打开全盘与会话搜索浮层（`shell.overlay`），`Ctrl+F` 打开当前会话内查找栏。
- **同源路由**：`POST /dsh-locator/v1/find`、`POST /dsh-locator/v1/read`、`POST /dsh-locator/v1/status`（仅面向文件检索；旧 `/content*` 端点已标记弃用，计划在 `0.25.0` 移除）。

### CLI 与 MCP 入口

- `dsh-locator`：命令行检索与状态检查入口。
- `dsh-locator-mcp`：遵循 MCP `2025-11-25` 协议（`--api=2026-11`）的本地 MCP 服务器，配置示例见 `examples/mcp/claude.json` 与 [docs/cli-mcp.md](docs/cli-mcp.md)。

## 配置

在 DSH 的 `cordis.patch.yml` 或插件配置中调整常用项（完整配置字典见 [docs/config.md](docs/config.md)）：

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `roots` | 当前用户主目录（`$HOME`） | 纳入索引的根目录列表（建议显式限定为工作区目录，避免首次全盘扫描整个主目录） |
| `contentIndex` | `true` | 是否开启文件正文全文索引 |
| `contentLazy` | `true` | 是否按需懒加载正文索引以降低首次启动开销 |
| `contentMaxTotalBytes` | `1600000000` | 正文索引总字节数上限（约 1.6 GB） |
| `contentMaxFiles` | `200000` | 正文索引最大文件数上限 |
| `contentMaxSessions` | `1000` | 纳入索引的 DSH 历史会话数上限 |
| `notIndexed` / `notSearchable` / `notReadable` | 空数组 | 三级隔离规则；`notReadable` 为硬读取围栏，命中返回 `scope-denied` |
| `stateDir` | 平台缓存目录 | 索引与状态存放目录（Windows `%LOCALAPPDATA%\dsh-locator`，macOS `~/Library/Application Support/dsh-locator`，Linux `~/.cache/dsh-locator`） |
| `resourcePreset` | `'balanced'` | 资源占用预设 |
| `windowsUsn` | `false` | Windows 下是否启用 NTFS USN 日志加速 |
| `enableAdminTools` | `false` | 是否向 Agent 暴露管理与自检工具 |
| `legacyTools` | `false` | 是否注册旧版兼容工具名 |

## 安全边界、权限与已知限制

- **纯本地离线索引**：不上传文件内容，无遥测上报；POSIX 环境下 `stateDir` 与内部状态文件默认收紧为 `0700` / `0600` 权限。
- **路径与符号链接防护**：打开或读取文件时执行 `realpath`、`O_NOFOLLOW` 以及 inode/device 校验，且 `notReadable` 围栏对所有读写入口强制返回 `scope-denied`；调用系统默认程序打开文件时仍存在极短的 OS 级 TOCTOU 残留窗口。
- **可选外链新鲜度检查**：若手动启用 `urlFreshness: true`，插件内置 SSRF 校验以拦截内网、回环、链路本地与多播地址；但理论上仍存在 DNS Rebinding 窗口，敏感环境建议保持关闭。
- **已知限制**：图片文件默认不执行 OCR（需自行配置 `ocrCommand`）；WSL 环境下访问 `/mnt/c` 等挂载盘可能遗漏 Windows 侧文件变更通知；Linux 受 `inotify` 监控句柄配额限制；macOS 本地开发使用 `CGO_ENABLED=0` 构建时会退回 `kqueue`（存在 4,096 目录上限，正式发布包在 macOS 上以 cgo `FSEvents` 编译）。

## 兼容性

| 维度 | 要求 |
|---|---|
| DeepSeek Harness | `>=0.3.0-rc.4 <0.4.0-0 \|\| >=0.4.0-rc.1 <0.5.0-0`（含 `0.4.1-alpha.1` PTC 默认模式） |
| Node.js | `^24.22.3 \|\| >=26.13.1` |
| 操作系统与架构 | Windows / macOS / Linux（`x64` 与 `arm64`，均内置对应 `indexd` 二进制） |
| 包管理器（源码开发） | `pnpm@12.16.1` |

版本升级与迁移注意事项见 [docs/upgrade.md](docs/upgrade.md)。

## 扩展与进阶

- **CLI 与 MCP 联动**：通过 `dsh-locator-mcp --api=2026-11` 将本机索引暴露给外部 MCP 客户端，详见 [docs/cli-mcp.md](docs/cli-mcp.md)。
- **诊断与评估脚本**：源码仓库提供 `pnpm run doctor` 环境体检脚本与 `pnpm run eval:ai` 检索评估脚本。
- **性能调优**：针对超大仓库或低内存机器，可通过 `resourcePreset`、`contentMaxTotalBytes` 与 `notIndexed` 精细控制资源边界，详见 [docs/performance.md](docs/performance.md)。

## FAQ

**需要单独安装 Everything 或配置 `es.exe` 吗？**
不需要。`dsh-locator` 内置跨平台 Go 引擎 `indexd`，开箱即可在 Windows、macOS 与 Linux 上完成建索引与检索。

**为什么 Agent 里默认只看到 5 个工具，找不到旧版 `locator_search`？**
为控制模型上下文提示预算并统一返回信封，默认仅注册 3 个常驻读工具与 2 个延迟加载读工具。若现有工作流仍依赖旧工具名，可在配置中设置 `legacyTools: true`。

**索引卡住、漏扫或权限报错如何排查？**
先运行 `locator_status` 或 `pnpm run doctor` 查看监听状态与目录配额，常见平台问题（如 Linux `inotify` 上限、WSL 跨盘监听）见 [docs/troubleshooting.md](docs/troubleshooting.md)。

## 生态与互操作

`dsh-locator` 属于 [PerryLink DSH 插件生态](https://github.com/PerryLink)，并已收录于 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。可与文档抽取类、引用核验类或知识库同步类 DSH 插件配合，由 `dsh-locator` 负责全盘快速定位与原文片段读取，再交由下游插件进行结构化分析。

## 开发与许可证

```sh
pnpm install
pnpm run check
```

`pnpm run check` 会依次执行 TypeScript 类型检查、Vitest 单元测试、Agent Schema 校验、`pack-check` 打包清单校验、`verify` 引擎与隐私路径检查以及构建产物一致性校验。

本项目采用 [Apache-2.0](LICENSE) 许可证开源。

<!-- automd:footer -->
本项目由 [PerryLink](https://github.com/PerryLink) 独立维护，采用 Apache-2.0 许可证，非 DeepSeek 官方出品，亦不代表任何官方认证或背书。
<!-- /automd:footer -->
