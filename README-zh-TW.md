# dsh-locator

[简体中文](README.md) | [English](README-en.md) | 繁體中文 | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（相容 `0.4.1-alpha.1` PTC 預設模式） · Node `^24.22.3 || >=26.13.1` · 跨平台全盤本地索引（Windows / macOS / Linux）

## 簡介

`dsh-locator` 是面向 DeepSeek Harness 的跨平台全盤毫秒級檔案與會話檢索引擎外掛。它內建獨立的本地 Go 索引守護進程（`indexd`），無須安裝 Everything 或 `es.exe`，即可在 Windows、macOS 與 Linux 上提供統一的檔名搜尋、正文全文搜尋、DSH 歷史會話檢索、Agent 工具組與 Web 快捷鍵搜尋面板（`Ctrl+Shift+F`）。

- **記得名字不記得目錄**：透過自建全盤檔名與路徑索引直接命中。
- **記得原話不記得位置**：正文 FTS 與 DSH 會話檢索共用同一套工具與回傳信封，命中後可直接開啟檔案或跳回原始對話。
- **零外部依賴、全離線運行**：內建 6 平台 `indexd` 二進位檔，索引與快取全數保留於本地。

![dsh-locator 檢索流程](docs/assets/dsh-locator-flow-v5-light.svg)

## 快速上手

透過 DSH CLI 安裝至 Web 配置：

```sh
dsh plugin --profile web add dsh-locator
```

或使用離線 `.tgz` 安裝包：

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

啟動 DSH Web 後按 `Ctrl+Shift+F` 開啟全盤搜尋面板，或在對話中呼叫 `locator_find` 驗證。完整說明見 [docs/install.md](docs/install.md)。

## 核心能力

| 能力維度 | 說明 | 入口 |
| --- | --- | --- |
| 檔名與路徑檢索 | 類 Everything 查詢語法（副檔名、路徑、正則、大小、修改時間） | `locator_find` 或 Web 面板 |
| 正文全文檢索 | 本地 FTS 正文索引，支援程式碼、Markdown、PDF、DOCX（預設懶建索引） | `locator_find`（`mode: 'body'`）或 Content 分頁 |
| DSH 歷史會話檢索 | 檢索本地會話紀錄並附帶 `sessionId` / `messageId` / `eventRef` | `locator_find`、`locator_read` |
| 精確片段讀取與引用 | 依行號或偏移讀取上下文並產出穩定引用句柄 | `locator_read`、`locator_resolve`、`locator_cite` |
| Web 搜尋面板與頁內查找 | 全域 `Ctrl+Shift+F` 浮層與 `Ctrl+F` 會話內搜尋 | DSH Web `shell.overlay` |
| 獨立 CLI 與 MCP 服務 | 脫離 DSH 於終端或外部 MCP 客戶端復用同一本地索引 | `dsh-locator`、`dsh-locator-mcp` |

## 工作原理

`dsh-locator` 由 TypeScript/Node 外掛殼層與預編譯 Go 引擎 `indexd`（`linux/win32/darwin` × `x64/arm64`）組成。啟動後按需拉起 `indexd`，針對 `roots` 建立持久化檔名索引與懶載入正文索引，並透過平台原生監聽機制（`inotify`、`FSEvents`、Windows 目錄監聽與可選 `USN`）維持增量更新。

![dsh-locator 架構圖](docs/assets/architecture.svg)

所有工具與同源 HTTP 路由統一採用 `apiVersion 2026-11` 信封，預設僅暴露精簡唯讀工具面。效能基準詳見 [docs/performance.md](docs/performance.md)。

## 命令、工具與介面

- **常駐唯讀工具**：`locator_find`、`locator_read`、`locator_status`。
- **延遲載入唯讀工具**：`locator_resolve`、`locator_cite`。
- **可選管理與舊版工具**：`locator_admin` 等須設定 `enableAdminTools: true`；舊版工具名須開啟 `legacyTools: true`（見 [docs/agent.md](docs/agent.md)）。
- **Web 快捷鍵與路由**：`Ctrl+Shift+F`、`Ctrl+F`；`POST /dsh-locator/v1/find`、`/read`、`/status`。
- **CLI 與 MCP**：`dsh-locator`、`dsh-locator-mcp --api=2026-11`（見 [docs/cli-mcp.md](docs/cli-mcp.md)）。

## 配置

於 `cordis.patch.yml` 或外掛設定中調整常用項目（完整字典見 [docs/config.md](docs/config.md)）：

| 配置項 | 預設值 | 說明 |
| --- | --- | --- |
| `roots` | `$HOME` | 納入索引的根目錄列表 |
| `contentIndex` | `true` | 是否啟用檔案正文全文索引 |
| `contentLazy` | `true` | 是否按需懶載入正文索引 |
| `contentMaxTotalBytes` | `1600000000` | 正文索引總位元組上限（約 1.6 GB） |
| `contentMaxFiles` | `200000` | 正文索引最大檔案數上限 |
| `contentMaxSessions` | `1000` | 納入索引的 DSH 歷史會話數上限 |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | 三級隔離規則；`notReadable` 強制回傳 `scope-denied` |
| `stateDir` | 平台快取目錄 | 索引與狀態儲存目錄 |
| `resourcePreset` | `'balanced'` | 資源佔用預設檔 |
| `windowsUsn` | `false` | Windows 下是否啟用 NTFS USN 加速 |
| `enableAdminTools` | `false` | 是否註冊管理與自檢工具 |
| `legacyTools` | `false` | 是否註冊舊版相容工具名 |

## 安全邊界、權限與已知限制

- **純本地離線索引**：不上傳檔案內容，無遙測上報；POSIX 下收緊 `stateDir` 權限為 `0700` / `0600`。
- **路徑與符號連結防護**：採用 `realpath`、`O_NOFOLLOW` 與 inode/device 校驗，`notReadable` 強制回傳 `scope-denied`。
- **可選外鏈新鮮度檢查**：預設關閉，啟用時內建 SSRF 校驗。
- **已知限制**：圖片預設不執行 OCR；WSL 掛載盤可能遺漏 Windows 變更事件；Linux 受 `inotify` 配額限制。

## 相容性

- **DeepSeek Harness**：`>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`（含 `0.4.1-alpha.1` PTC 預設模式）。
- **Node.js**：`^24.22.3 || >=26.13.1`。
- **作業系統與架構**：Windows / macOS / Linux（`x64`、`arm64`，均內建 `indexd`）。
- 升級注意事項見 [docs/upgrade.md](docs/upgrade.md)。

## 擴充與進階

- 透過 `dsh-locator-mcp --api=2026-11` 供外部 MCP 客戶端復用本地索引（[docs/cli-mcp.md](docs/cli-mcp.md)）。
- 執行 `pnpm run doctor` 檢查環境，或以 `pnpm run eval:ai` 評估檢索品質。
- 透過 `resourcePreset`、`contentMaxTotalBytes` 與 `notIndexed` 微調大型倉庫資源上限（[docs/performance.md](docs/performance.md)）。

## FAQ

- **需要額外安裝 Everything 嗎？** 不需要，外掛內建跨平台 Go 引擎 `indexd`。
- **為何預設只看到 5 個工具？** 為精簡上下文預算；如需舊工具名可開啟 `legacyTools: true`。
- **索引卡住或配額不足如何排查？** 請執行 `locator_status` 或 `pnpm run doctor`，並參考 [docs/troubleshooting.md](docs/troubleshooting.md)。

## 生態與互操作

屬於 PerryLink DSH 外掛生態，可與文件抽取、引用核驗與知識庫同步外掛協作，提供全盤快速定位與精確片段讀取。

## 開發與授權條款

```sh
pnpm install
pnpm run check
```

採用 [Apache-2.0](LICENSE) 授權。本外掛為社群專案，與 DeepSeek 官方無關。
